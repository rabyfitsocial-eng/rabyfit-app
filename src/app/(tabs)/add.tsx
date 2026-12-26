import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { Button, Card, Row, Screen, Section, T } from '@/components/ui';
import { todayKey, useApp } from '@/state/AppState';
import { font, spacing } from '@/theme/colors';

export default function Add() {
  const { t, colors, weights, addWeight, addWater, water } = useApp();
  const [weight, setWeight] = useState(String(weights[weights.length - 1]?.kg ?? ''));
  const [saved, setSaved] = useState(false);
  const waterMl = water.date === todayKey() ? water.ml : 0;

  return (
    <Screen title={t('add.title')}>
      <Section title={t('add.weight')}>
        <Card style={{ gap: spacing.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm }}>
            <TextInput
              accessibilityLabel={t('add.weight')}
              keyboardType="numeric"
              value={weight}
              selectTextOnFocus
              onChangeText={(s) => {
                setWeight(s);
                setSaved(false);
              }}
              style={[font.hero, { flex: 1, color: colors.text, padding: 0 }]}
            />
            <T muted>kg</T>
          </View>
          <Button
            title={saved ? t('add.saved') : t('common.save')}
            variant={saved ? 'secondary' : 'primary'}
            onPress={() => {
              const kg = Number(weight.replace(',', '.'));
              if (kg > 20 && kg < 400) {
                addWeight(kg);
                setSaved(true);
              }
            }}
          />
        </Card>
      </Section>

      <View>
        <Row title={t('add.water')} value={t('add.waterToday', { ml: waterMl })} onPress={() => addWater(250)} />
        <Row title={t('add.scanMeal')} value={t('common.comingSoon')} />
        <Row title={t('add.scanBarcode')} value={t('common.comingSoon')} />
        <Row title={t('add.freeWorkout')} value={t('common.comingSoon')} />
      </View>
    </Screen>
  );
}
