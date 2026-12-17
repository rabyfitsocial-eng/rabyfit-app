import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Button, Card, Screen, Section, T, type IconName } from '@/components/ui';
import { todayKey, useApp } from '@/state/AppState';
import { font, radius, spacing } from '@/theme/colors';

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
            icon={saved ? 'checkmark' : undefined}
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

      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <Tile icon="water-outline" title={t('add.water')} sub={t('add.waterToday', { ml: waterMl })} onPress={() => addWater(250)} />
        <Tile icon="camera-outline" title={t('add.scanMeal')} sub={t('common.comingSoon')} disabled />
      </View>
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <Tile icon="barcode-outline" title={t('add.scanBarcode')} sub={t('common.comingSoon')} disabled />
        <Tile icon="stopwatch-outline" title={t('add.freeWorkout')} sub={t('common.comingSoon')} disabled />
      </View>
    </Screen>
  );
}

function Tile({ icon, title, sub, onPress, disabled }: { icon: IconName; title: string; sub: string; onPress?: () => void; disabled?: boolean }) {
  const { colors } = useApp();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, { backgroundColor: colors.surface, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }]}
    >
      <View style={[styles.tileIcon, { backgroundColor: disabled ? colors.surfaceAlt : colors.accent }]}>
        <Ionicons name={icon} size={20} color={disabled ? colors.textMuted : colors.onAccent} />
      </View>
      <T variant="h3">{title}</T>
      <T variant="small" muted>
        {sub}
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm, minHeight: 140 },
  tileIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
});
