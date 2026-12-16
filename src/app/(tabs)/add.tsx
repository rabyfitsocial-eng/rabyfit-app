import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { Button, Card, Screen, T } from '@/components/ui';
import { todayKey, useApp } from '@/state/AppState';
import { font, radius, spacing } from '@/theme/colors';

export default function Add() {
  const { t, colors, profile, addWeight, addWater, water } = useApp();
  const [weight, setWeight] = useState(String(profile?.weightKg ?? ''));
  const [saved, setSaved] = useState(false);
  const waterMl = water.date === todayKey() ? water.ml : 0;

  return (
    <Screen title={t('add.title')}>
      <Card>
        <T variant="h3">{t('add.weight')}</T>
        <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
          <TextInput
            accessibilityLabel={t('add.weight')}
            keyboardType="numeric"
            value={weight}
            onChangeText={(s) => {
              setWeight(s);
              setSaved(false);
            }}
            style={[
              font.h2,
              { flex: 1, color: colors.text, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.md },
            ]}
          />
          <T muted>kg</T>
          <Button
            title={t('common.save')}
            onPress={() => {
              const kg = Number(weight.replace(',', '.'));
              if (kg > 20 && kg < 400) {
                addWeight(kg);
                setSaved(true);
              }
            }}
          />
        </View>
        {saved && <T variant="small" accent>{t('add.saved')}</T>}
      </Card>

      <Card>
        <T variant="h3">{t('nutrition.water')}</T>
        <T muted>{t('add.waterToday', { ml: waterMl })}</T>
        <Button title={t('add.water')} icon="water-outline" variant="secondary" onPress={() => addWater(250)} />
      </Card>

      <Card>
        <Button title={t('add.scanMeal')} icon="camera-outline" variant="ghost" disabled onPress={() => undefined} />
        <Button title={t('add.scanBarcode')} icon="barcode-outline" variant="ghost" disabled onPress={() => undefined} />
        <T variant="small" muted style={{ textAlign: 'center' }}>
          {t('common.comingSoon')}
        </T>
      </Card>
    </Screen>
  );
}
