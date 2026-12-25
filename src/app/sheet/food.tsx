import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Sheet } from '@/components/Sheet';
import { Row } from '@/components/ui';
import { FEATURES } from '@/config/features';
import type { FoodParams } from '@/lib/foodNav';
import { recentFoods } from '@/lib/nutrition';
import { useApp } from '@/state/AppState';

/** Alle Wege, etwas zu Essen einzutragen */
export default function FoodSheet() {
  const { t, nutrition } = useApp();
  const { date, meal } = useLocalSearchParams<FoodParams>();
  const params = { ...(date ? { date } : {}), ...(meal ? { meal } : {}) };
  const recent = recentFoods(nutrition.diary, 3)
    .map((r) => r.food.name)
    .join(', ');
  return (
    <Sheet title={t('foodSheet.title')}>
      <View>
        <Row icon="barcode" title={t('foodSheet.scan')} hint={t('foodSheet.scanHint')} onPress={() => router.replace({ pathname: '/food/scan', params })} />
        {FEATURES.mealPhoto && (
          <Row icon="camera" title={t('foodSheet.photo')} hint={t('foodSheet.photoHint')} onPress={() => router.replace({ pathname: '/food/photo', params })} />
        )}
        <Row
          icon="search"
          title={t('nutrition.search')}
          hint={recent ? t('foodSheet.recent', { names: recent }) : t('foodSheet.searchHint')}
          onPress={() => router.replace({ pathname: '/food', params })}
        />
        <Row icon="plus" title={t('nutrition.own')} hint={t('foodSheet.ownHint')} onPress={() => router.replace({ pathname: '/food/own', params })} />
      </View>
    </Sheet>
  );
}
