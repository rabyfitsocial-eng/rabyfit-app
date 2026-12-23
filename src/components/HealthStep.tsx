import { View } from 'react-native';

import { Card, Chip, Option, T } from '@/components/ui';
import {
  BODY_REGIONS,
  CONDITIONS,
  INJURY_KINDS,
  RED_FLAGS,
  type BodyRegion,
  type Condition,
  type HealthCheck,
  type Injury,
  type InjuryKind,
  type InjuryStatus,
  type RedFlag,
} from '@/lib/health';
import { useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

/** Antworten im Gesundheits-Check, solange er ausgefüllt wird. Nichts ist vorausgewählt. */
export type HealthDraft = {
  skip?: boolean;
  redFlags: RedFlag[];
  flagsNone?: boolean;
  conditions: Condition[];
  conditionsNone?: boolean;
  injuries: Injury[];
  injuriesNone?: boolean;
  /** Ärztliche Freigabe bestätigt (freiwillig, ohne sie gibt es bei Warnzeichen keinen Plan) */
  cleared?: boolean;
  /** Zeitpunkt einer schon gespeicherten Freigabe */
  clearedAt?: string;
  consent?: boolean;
};

export const emptyHealthDraft = (): HealthDraft => ({ redFlags: [], conditions: [], injuries: [] });

export function healthDraftFrom(h?: HealthCheck): HealthDraft {
  if (!h) return emptyHealthDraft();
  return {
    redFlags: h.redFlags,
    flagsNone: h.redFlags.length === 0,
    conditions: h.conditions,
    conditionsNone: h.conditions.length === 0,
    injuries: h.injuries,
    injuriesNone: h.injuries.length === 0,
    cleared: !!h.clearedAt,
    clearedAt: h.clearedAt,
    consent: true,
  };
}

/** Ist der Schritt vollständig? Jede Frage braucht eine Antwort. Die ärztliche Freigabe darf offen bleiben. */
export function healthComplete(d: HealthDraft) {
  if (d.skip) return true;
  const flags = d.flagsNone || d.redFlags.length > 0;
  const cond = d.conditionsNone || d.conditions.length > 0;
  const inj = d.injuriesNone || (d.injuries.length > 0 && d.injuries.every((i) => i.kinds.length > 0));
  return flags && cond && inj && !!d.consent;
}

export function healthFromDraft(d: HealthDraft, previousConsentAt?: string): HealthCheck | undefined {
  if (d.skip || !healthComplete(d)) return undefined;
  return {
    redFlags: d.redFlags,
    conditions: d.conditions,
    injuries: d.injuries,
    ...(d.redFlags.length && d.cleared ? { clearedAt: d.clearedAt ?? new Date().toISOString() } : {}),
    consentAt: previousConsentAt ?? new Date().toISOString(),
  };
}

const toggle = <X,>(list: X[], x: X) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

export function HealthStep({ d, onChange }: { d: HealthDraft; onChange: (d: HealthDraft) => void }) {
  const { t, colors } = useApp();
  const set = (p: Partial<HealthDraft>) => onChange({ ...d, ...p });

  const injury = (r: BodyRegion) => d.injuries.find((i) => i.region === r);
  const toggleRegion = (r: BodyRegion) =>
    set({
      injuriesNone: false,
      injuries: injury(r) ? d.injuries.filter((i) => i.region !== r) : [...d.injuries, { region: r, kinds: [], status: 'recent' }],
    });
  const updateInjury = (r: BodyRegion, p: Partial<Injury>) => set({ injuries: d.injuries.map((i) => (i.region === r ? { ...i, ...p } : i)) });

  return (
    <View style={{ gap: spacing.lg }}>
      <Option label={t('health.skip')} selected={!!d.skip} onPress={() => set({ skip: !d.skip })} />
      {d.skip ? (
        <T variant="small" muted>
          {t('health.skipHint')}
        </T>
      ) : (
        <>
          {/* Warnzeichen */}
          <View style={{ gap: spacing.sm }}>
            <T variant="h3">{t('health.flagsTitle')}</T>
            {RED_FLAGS.map((f) => (
              <Option
                key={f}
                label={t(`health.flags.${f}`)}
                selected={d.redFlags.includes(f)}
                // Neue Angaben brauchen eine neue Freigabe
                onPress={() => set({ redFlags: toggle(d.redFlags, f), flagsNone: false, cleared: false, clearedAt: undefined })}
              />
            ))}
            <Option label={t('health.none')} selected={!!d.flagsNone} onPress={() => set({ flagsNone: !d.flagsNone, redFlags: [], cleared: false, clearedAt: undefined })} />
          </View>

          {d.redFlags.length > 0 && (
            <Card style={{ gap: spacing.md, borderTopWidth: 2, borderTopColor: colors.accent }}>
              <T>{t('health.warning')}</T>
              <Option
                label={t('health.cleared')}
                hint={t('health.clearedHint')}
                selected={!!d.cleared}
                onPress={() => set({ cleared: !d.cleared, clearedAt: undefined })}
              />
            </Card>
          )}

          {/* Bekannte Umstände */}
          <View style={{ gap: spacing.sm }}>
            <T variant="h3">{t('health.conditionsTitle')}</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {CONDITIONS.map((c) => (
                <Chip
                  key={c}
                  label={t(`health.conditions.${c}`)}
                  selected={d.conditions.includes(c)}
                  onPress={() => set({ conditions: toggle(d.conditions, c), conditionsNone: false })}
                />
              ))}
              <Chip label={t('health.none')} selected={!!d.conditionsNone} onPress={() => set({ conditionsNone: !d.conditionsNone, conditions: [] })} />
            </View>
            {d.conditions.includes('pregnancy') && (
              <Card style={{ borderTopWidth: 2, borderTopColor: colors.accent }}>
                <T>{t('health.pregnancyHint')}</T>
              </Card>
            )}
          </View>

          {/* Verletzungen nach Körperregion */}
          <View style={{ gap: spacing.sm }}>
            <T variant="h3">{t('health.injuriesTitle')}</T>
            <T variant="small" muted>
              {t('health.injuriesHint')}
            </T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {BODY_REGIONS.map((r) => (
                <Chip key={r} label={t(`health.regions.${r}`)} selected={!!injury(r)} onPress={() => toggleRegion(r)} />
              ))}
              <Chip label={t('health.none')} selected={!!d.injuriesNone} onPress={() => set({ injuriesNone: !d.injuriesNone, injuries: [] })} />
            </View>
            {d.injuries.map((i) => (
              <Card key={i.region} style={{ gap: spacing.sm }}>
                <T variant="h3">{t(`health.regions.${i.region}`)}</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                  {INJURY_KINDS.map((k: InjuryKind) => (
                    <Chip key={k} label={t(`health.kinds.${k}`)} selected={i.kinds.includes(k)} onPress={() => updateInjury(i.region, { kinds: toggle(i.kinds, k) })} />
                  ))}
                </View>
                {(['recent', 'old'] as InjuryStatus[]).map((s) => (
                  <Option key={s} label={t(`health.status.${s}`)} selected={i.status === s} onPress={() => updateInjury(i.region, { status: s })} />
                ))}
              </Card>
            ))}
          </View>

          <Option label={t('health.consent')} selected={!!d.consent} onPress={() => set({ consent: !d.consent })} />
        </>
      )}
    </View>
  );
}
