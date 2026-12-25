import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, View } from 'react-native';

import { Field } from '@/components/NumberField';
import { Button, IconButton, Metric, Option, Screen, Section, T } from '@/components/ui';
import { backToDiary, readDate, readMeal, type FoodParams } from '@/lib/foodNav';
import { askMeal, exampleMeal, NOTE_LENGTH, PHOTO_EDGE, type MealItem, type MealResult } from '@/lib/mealPhoto';
import { mealForHour, parseAmount, portion, total } from '@/lib/nutrition';
import { supabase } from '@/lib/supabase';
import { todayKey, useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

type Photo = { uri: string; base64: string };
type Line = MealItem & { key: string; text: string };
type Problem = Exclude<MealResult['status'], 'found'> | 'denied' | 'broken';

/** Essen fotografieren, von der KI schätzen lassen, Mengen prüfen und eintragen */
export default function PhotoFood() {
  const { t, lang, colors, account, nutrition, saveFood, setPhotoConsent } = useApp();
  const params = useLocalSearchParams<FoodParams>();
  const meal = readMeal(params.meal, mealForHour(new Date().getHours()));
  const date = readDate(params.date, todayKey());
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [lines, setLines] = useState<Line[] | null>(null);
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  const live = !!supabase;
  const consent = !!nutrition.photoConsentAt;
  const locale = lang === 'de' ? 'de-DE' : 'en-GB';
  const fmt = (n: number) => n.toLocaleString(locale, { maximumFractionDigits: n < 10 ? 1 : 0 });

  const take = async (from: 'camera' | 'library') => {
    setProblem(null);
    try {
      if (from === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return setProblem('denied');
      const res = await (from === 'camera' ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync)({ mediaTypes: 'images' });
      const shot = res.assets?.[0];
      if (res.canceled || !shot) return;
      // Verkleinern spart Kosten. Beim Neuspeichern fallen auch Aufnahmeort und Kameradaten weg.
      const work = ImageManipulator.manipulate(shot.uri);
      if (Math.max(shot.width, shot.height) > PHOTO_EDGE) work.resize(shot.width >= shot.height ? { width: PHOTO_EDGE } : { height: PHOTO_EDGE });
      const small = await (await work.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
      if (!open.current) return;
      if (!small.base64) return setProblem('broken');
      setLines(null);
      // Im Browser steht vor den Daten noch „data:image/jpeg;base64,“
      setPhoto({ uri: small.uri, base64: small.base64.replace(/^data:[^,]*,/, '') });
    } catch {
      if (open.current) setProblem('broken');
    }
  };

  const show = (items: MealItem[]) => setLines(items.map((x, i) => ({ ...x, key: `${Date.now()}-${i}`, text: String(x.grams) })));
  const ask = async () => {
    if (!photo || busy) return;
    setProblem(null);
    if (!supabase) return show(exampleMeal(lang));
    setBusy(true);
    const res = await askMeal(supabase, { base64: photo.base64, note, lang });
    if (!open.current) return;
    setBusy(false);
    if (res.status === 'found') show(res.items);
    else {
      setLines(null);
      setProblem(res.status);
    }
  };

  const grams = (l: Line) => {
    const g = parseAmount(l.text);
    return g !== null && g >= 1 && g <= 5000 ? g : null;
  };
  const valid = !!lines?.length && lines.every((l) => grams(l) !== null);
  const sum = total((lines ?? []).map((l) => ({ id: l.key, date, meal, food: l.food, grams: grams(l) ?? 0 })));

  const save = () => {
    if (!valid || !lines || !live) return;
    for (const l of lines) saveFood({ id: l.key, date, meal, food: l.food, grams: grams(l) ?? 0 });
    backToDiary();
  };

  const consentBox = (
    <Option role="checkbox" label={t('nutrition.photoConsent')} hint={t('nutrition.photoConsentHint')} selected={consent} onPress={() => setPhotoConsent(!consent)} />
  );

  return (
    <Screen eyebrow={t(`nutrition.meals.${meal}`)} title={t('nutrition.photo')} showHeaderActions={false} onBack={() => router.back()}>
      {photo ? (
        <Image source={{ uri: photo.uri }} accessibilityLabel={t('nutrition.photoAlt')} resizeMode="cover" style={{ width: '100%', height: 240 }} />
      ) : (
        <T muted>{t('nutrition.photoText')}</T>
      )}

      {lines ? (
        <>
          {!live && <T accent>{t('nutrition.photoExample')}</T>}
          <View style={{ gap: spacing.lg }}>
            <View>
              <T variant="hero">{Math.round(sum.kcal).toLocaleString(locale)}</T>
              <T muted>{t('nutrition.photoKcal')}</T>
            </View>
            <View style={{ flexDirection: 'row', gap: spacing.md }}>
              <Metric small label={t('nutrition.protein')} value={fmt(sum.protein)} unit="g" />
              <Metric small label={t('nutrition.carbs')} value={fmt(sum.carbs)} unit="g" />
              <Metric small label={t('nutrition.fat')} value={fmt(sum.fat)} unit="g" />
            </View>
          </View>
          <Section title={t('nutrition.photoCheck')}>
            <View>
              {lines.map((l) => {
                const n = portion(l.food.per100, grams(l) ?? 0);
                return (
                  <View key={l.key} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                    <View style={{ flex: 1 }}>
                      <Field
                        label={l.food.name}
                        hint={t('nutrition.photoLine', { kcal: Math.round(n.kcal).toLocaleString(locale), protein: fmt(n.protein) })}
                        value={l.text}
                        maxLength={5}
                        onChange={(text) => setLines((x) => x && x.map((o) => (o.key === l.key ? { ...o, text } : o)))}
                      />
                    </View>
                    <T muted>g</T>
                    <IconButton icon="close" label={t('nutrition.photoRemove', { name: l.food.name })} onPress={() => setLines((x) => x && x.filter((o) => o.key !== l.key))} />
                  </View>
                );
              })}
            </View>
          </Section>
          {lines.length > 0 && !valid && (
            <T variant="small" style={{ color: colors.danger }}>
              {t('nutrition.badAmount')}
            </T>
          )}
          {live && <Button title={t('nutrition.save')} icon="checkmark" disabled={!valid || busy} onPress={save} />}
          <T variant="small" muted>
            {t('nutrition.photoEstimate')}
          </T>
        </>
      ) : null}

      {busy && <T muted>{t('nutrition.photoBusy')}</T>}
      {problem && (
        <View style={{ gap: spacing.md }}>
          <T>{t(`nutrition.photoProblem.${problem}`)}</T>
          {problem === 'signin' && <Button title={t('nutrition.photoSignin')} variant="secondary" onPress={() => router.push('/account')} />}
        </View>
      )}

      {photo && (
        <View style={{ gap: spacing.lg }}>
          <Field label={t('nutrition.photoNote')} value={note} onChange={setNote} keyboard="default" maxLength={NOTE_LENGTH} placeholder={t('nutrition.photoNoteExample')} />
          <T variant="small" muted>
            {t('nutrition.photoNoteHint')}
          </T>
          {/* Ohne Einwilligung geht es nicht weiter, deshalb steht sie dann direkt über dem Knopf */}
          {live && account && !consent && consentBox}
          {live && !account ? (
            <Button title={t('nutrition.photoSignin')} onPress={() => router.push('/account')} />
          ) : (
            <Button
              title={t(lines ? 'nutrition.photoRetry' : 'nutrition.photoAsk')}
              variant={lines ? 'secondary' : 'primary'}
              disabled={busy || (live && !consent)}
              onPress={() => void ask()}
            />
          )}
        </View>
      )}

      {live ? (
        (consent || !photo || !account) && consentBox
      ) : (
        <T variant="small" muted>
          {t('nutrition.photoDemo')}
        </T>
      )}

      <View style={{ gap: spacing.md }}>
        <Button title={t(photo ? 'nutrition.photoAgain' : 'nutrition.photoTake')} icon="camera-outline" variant={photo ? 'ghost' : 'primary'} disabled={busy} onPress={() => void take('camera')} />
        <Button title={t('nutrition.photoPick')} icon="image-outline" variant={photo ? 'ghost' : 'secondary'} disabled={busy} onPress={() => void take('library')} />
      </View>
    </Screen>
  );
}
