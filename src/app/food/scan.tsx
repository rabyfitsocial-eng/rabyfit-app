import { CameraView, useCameraPermissions, type BarcodeType } from 'expo-camera';
import Constants from 'expo-constants';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, View } from 'react-native';

import { Field } from '@/components/NumberField';
import { Button, Screen, T } from '@/components/ui';
import { APP_NAME } from '@/config/brand';
import type { FoodParams } from '@/lib/foodNav';
import type { Food } from '@/lib/nutrition';
import { lookupBarcode, productCode, validBarcode } from '@/lib/openFoodFacts';
import { useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

const TYPES: BarcodeType[] = ['ean13', 'ean8', 'upc_a', 'qr'];
const AGENT = `${APP_NAME}/${Constants.expoConfig?.version ?? '1.0.0'}`;

type Problem = { kind: 'missing' | 'incomplete' | 'offline' | 'bad'; code: string; name?: string };

/** Barcode scannen oder eintippen und bei Open Food Facts nachschlagen */
export default function ScanFood() {
  const { t, lang, colors, nutrition } = useApp();
  const { date, meal } = useLocalSearchParams<FoodParams>();
  const [permission, ask] = useCameraPermissions();
  const [number, setNumber] = useState('');
  const [busy, setBusy] = useState(false);
  const [otherQr, setOtherQr] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  // Die Kamera meldet denselben Code viele Male pro Sekunde
  const locked = useRef(false);
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  const target = { ...(date ? { date } : {}), ...(meal ? { meal } : {}) };
  // Ersetzt den Scanner, damit „Zurück“ wieder zur Suche führt
  const pick = (food: Food) => router.replace({ pathname: '/food/portion', params: { ...target, food: JSON.stringify(food) } });

  const lookup = async (code: string) => {
    if (locked.current) return;
    locked.current = true;
    if (!validBarcode(code)) return setProblem({ kind: 'bad', code });
    // Schon einmal gegessen: keine neue Anfrage nötig
    const known = nutrition.diary.findLast((e) => e.food.id === `off:${code}` || e.food.id === `own:${code}`);
    if (known) return pick(known.food);
    setProblem(null);
    setBusy(true);
    const res = await lookupBarcode(code, lang, AGENT);
    if (!open.current) return;
    setBusy(false);
    if (res.status === 'found') pick(res.food);
    else setProblem({ kind: res.status, code, name: res.status === 'incomplete' ? res.name : undefined });
  };
  const scanned = (type: string, data: string) => {
    if (locked.current) return;
    const code = productCode(data);
    if (code) void lookup(code);
    // Oft klebt ein Werbe-QR neben dem Strichcode: Hinweis zeigen, aber weiter scannen
    else if (type === 'qr') setOtherQr(true);
    else void lookup(data);
  };
  const again = () => {
    locked.current = false;
    setProblem(null);
  };

  return (
    <Screen title={t('nutrition.scanTitle')} showHeaderActions={false} onBack={() => router.back()}>
      <T muted>{t('nutrition.scanText')}</T>
      {permission?.granted ? (
        <View style={{ height: 260, overflow: 'hidden', backgroundColor: colors.surface }}>
          {!problem && !busy && (
            <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: TYPES }} onBarcodeScanned={({ type, data }) => scanned(type, data)} />
          )}
        </View>
      ) : permission && !permission.canAskAgain ? (
        <View style={{ gap: spacing.md }}>
          <T>{t('nutrition.scanDenied')}</T>
          {Platform.OS !== 'web' && <Button title={t('nutrition.scanSettings')} variant="secondary" onPress={() => void Linking.openSettings()} />}
        </View>
      ) : (
        <Button title={t('nutrition.scanAllow')} icon="camera-outline" onPress={() => void ask()} />
      )}

      {otherQr && !problem && !busy && <T>{t('nutrition.scanOtherQr')}</T>}
      {busy && <T muted>{t('nutrition.scanSearching')}</T>}
      {problem && (
        <View style={{ gap: spacing.md }}>
          <T>{t({ missing: 'nutrition.scanMissing', incomplete: 'nutrition.scanIncomplete', offline: 'nutrition.scanOffline', bad: 'nutrition.scanBad' }[problem.kind], { name: problem.name ?? '' })}</T>
          {problem.kind !== 'bad' && (
            <Button
              title={t('nutrition.own')}
              variant={problem.kind === 'offline' ? 'secondary' : 'primary'}
              onPress={() => router.replace({ pathname: '/food/own', params: { ...target, code: problem.code, ...(problem.name ? { name: problem.name } : {}) } })}
            />
          )}
          <Button title={t('nutrition.scanAgain')} variant="ghost" onPress={again} />
        </View>
      )}

      <View style={{ gap: spacing.md }}>
        <Field
          label={t('nutrition.scanNumber')}
          value={number}
          keyboard="number-pad"
          maxLength={14}
          onChange={(s) => {
            setNumber(s.replace(/\D/g, ''));
            if (problem) again();
          }}
        />
        <Button
          title={t('nutrition.scanLookup')}
          variant="secondary"
          disabled={busy || number.length < 8}
          onPress={() => {
            locked.current = false;
            void lookup(number);
          }}
        />
      </View>
      <T variant="small" faint>
        {t('nutrition.creditOff')}
      </T>
    </Screen>
  );
}
