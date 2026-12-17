// Supabase Edge Function "coach": leitet Chat-Anfragen an die Claude API weiter.
// Der API-Schlüssel liegt nur hier auf dem Server (Supabase Secret ANTHROPIC_API_KEY),
// nie in der App.
//
// Schutz vor fremden Kosten: Nur angemeldete Nutzer dürfen fragen, und jeder hat ein
// Tageslimit (Secret COACH_DAILY_LIMIT, Standard 30). Zählung in Tabelle coach_usage.
//
// Deploy:  supabase secrets set ANTHROPIC_API_KEY=...   (optional: CLAUDE_MODEL=..., COACH_DAILY_LIMIT=...)
//          supabase functions deploy coach
import Anthropic from 'npm:@anthropic-ai/sdk';
import { createClient } from 'npm:@supabase/supabase-js@2';

const client = new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY') });
// Standardmodell; über das Secret CLAUDE_MODEL austauschbar (z. B. ein günstigeres Modell).
const MODEL = Deno.env.get('CLAUDE_MODEL') ?? 'claude-opus-5-5';
const DAILY_LIMIT = Number(Deno.env.get('COACH_DAILY_LIMIT') ?? '30');

// Diese drei Werte setzt Supabase in Edge Functions automatisch.
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

// Fester System-Prompt (bleibt Byte für Byte gleich, damit Prompt-Caching greift).
const SYSTEM_PROMPT = `Du bist der KI-Coach der Fitness-App RABYFIT. Du hilfst bei Training, Athletik, Beweglichkeit und Erholung.

Regeln:
- Antworte in der Sprache des Nutzers (Deutsch oder Englisch, siehe "lang" im Kontext). Kurz, konkret, motivierend, ohne Fachchinesisch.
- Nutze den Kontext (Ziel, Level, Equipment, Körperdaten, Sportart, aktueller Plan) für persönliche Antworten.
- Du bist kein Arzt und die App ist kein Medizinprodukt: keine Diagnosen, keine Therapie, keine Aussagen zu Krankheiten. Bei Schmerzen, Verletzungen, Krankheit, Schwangerschaft oder Essstörungen empfiehlst du freundlich ärztlichen Rat.
- Zu Ernährung, Diäten und Supplements gibst du noch keine Ratschläge. Sag freundlich, dass das später in die App kommt. Keine Heilversprechen.
- Planänderungen schlägst du vor; der Nutzer muss sie bestätigen. Erfinde keine Daten, die nicht im Kontext stehen.
- Wenn du unsicher bist, sag das.`;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

type Incoming = {
  context: Record<string, unknown>;
  messages: { role: 'user' | 'assistant'; content: string }[];
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  try {
    // 1. Nur angemeldete Nutzer (der öffentliche App-Schlüssel allein reicht nicht)
    const authHeader = req.headers.get('Authorization') ?? '';
    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });
    const { data: userData } = await userClient.auth.getUser();
    const user = userData?.user;
    if (!user) return json({ error: 'unauthorized' }, 401);

    // 2. Tageslimit pro Nutzer
    const { data: allowed, error: limitError } = await admin.rpc('coach_take_message', {
      p_user: user.id,
      p_limit: DAILY_LIMIT,
    });
    if (limitError) {
      console.error('limit check failed', limitError.message);
      return json({ error: 'internal' }, 500);
    }
    if (!allowed) return json({ error: 'daily_limit' }, 429);

    const body = (await req.json()) as Incoming;
    const history = (body.messages ?? [])
      .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .slice(-20)
      .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
    // Die API verlangt, dass die Unterhaltung mit einer Nutzernachricht beginnt.
    while (history.length && history[0].role !== 'user') history.shift();
    if (!history.length) return json({ error: 'no message' }, 400);

    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 2000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low' },
      system: [
        { type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } },
        { type: 'text', text: `Kontext des Nutzers (JSON): ${JSON.stringify(body.context ?? {})}` },
      ],
      messages: history,
    });

    if (response.stop_reason === 'refusal') {
      return json({ reply: 'Dazu kann ich leider nichts sagen. Frag mich gern etwas anderes zu Training oder Erholung.' });
    }
    const reply = response.content
      .filter((b) => b.type === 'text')
      .map((b) => (b as { text: string }).text)
      .join('\n')
      .trim();
    return json({ reply });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return json({ error: 'rate_limited' }, 429);
    if (err instanceof Anthropic.APIError) {
      console.error('Claude API error', err.status, err.message);
      return json({ error: 'upstream' }, 502);
    }
    console.error(err);
    return json({ error: 'internal' }, 500);
  }
});

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}
