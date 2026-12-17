// Supabase Edge Function "coach": leitet Chat-Anfragen an die Claude API weiter.
// Der API-Schlüssel liegt nur hier auf dem Server (Supabase Secret ANTHROPIC_API_KEY),
// nie in der App.
//
// Deploy:  supabase secrets set ANTHROPIC_API_KEY=...   (optional: CLAUDE_MODEL=...)
//          supabase functions deploy coach
import Anthropic from 'npm:@anthropic-ai/sdk';

const client = new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY') });
// Standardmodell; über das Secret CLAUDE_MODEL austauschbar (z. B. ein günstigeres Modell).
const MODEL = Deno.env.get('CLAUDE_MODEL') ?? 'claude-opus-5-5';

// Fester System-Prompt (bleibt Byte für Byte gleich, damit Prompt-Caching greift).
const SYSTEM_PROMPT = `Du bist der KI-Coach der Fitness-App RABYFIT. Du hilfst bei Training, Athletik (vor allem American Football und Kampfsport), Ernährung und Regeneration.

Regeln:
- Antworte in der Sprache des Nutzers (Deutsch oder Englisch, siehe "lang" im Kontext). Kurz, konkret, motivierend, ohne Fachchinesisch.
- Nutze den Kontext (Ziel, Level, Equipment, Körperdaten, Sportart, aktueller Plan) für persönliche Antworten.
- Du bist kein Arzt und die App ist kein Medizinprodukt: keine Diagnosen, keine Therapie, keine Aussagen zu Krankheiten. Bei Schmerzen, Verletzungen, Krankheit, Schwangerschaft oder Essstörungen empfiehlst du freundlich ärztlichen Rat.
- Supplements nur evidenzbasiert, mit Hinweis auf Anti-Doping (Kölner Liste) bei Wettkampfsportlern. Keine Heilversprechen.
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
      return json({ reply: 'Dazu kann ich leider nichts sagen. Frag mich gern etwas anderes zu Training oder Ernährung.' });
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
