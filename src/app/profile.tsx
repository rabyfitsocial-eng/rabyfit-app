import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, Card, Chip, Divider, Metric, Screen, Section, T } from '@/components/ui';
import { APP_NAME } from '@/config/brand';
import { useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

export default function Profile() {
  const { t, profile, settings, setSettings, resetAll } = useApp();
  const [confirm, setConfirm] = useState(false);

  return (
    <Screen eyebrow={profile ? t(`goals.${profile.goal}`) : undefined} title={t('profile.title')} showHeaderActions={false} onBack={() => router.back()}>
      {profile && (
        <Card>
          <View style={{ flexDirection: 'row', gap: spacing.lg, alignItems: 'center' }}>
            <Metric small label={t('onboarding.weight')} value={String(profile.weightKg)} unit="kg" />
            <Divider vertical />
            <Metric small label={t('onboarding.height')} value={String(profile.heightCm)} unit="cm" />
            <Divider vertical />
            <Metric small label={t('onboarding.daysUnit')} value={`${profile.daysPerWeek}×`} />
          </View>
          {profile.sport !== 'none' && (
            <T muted>
              {t(`sports.${profile.sport}`)}
              {profile.position ? ` · ${profile.position}` : ''}
            </T>
          )}
          <Button title={t('profile.editProfile')} variant="ghost" onPress={() => router.push('/onboarding')} />
        </Card>
      )}

      <Section title={t('profile.settings')}>
        <Card style={{ gap: spacing.md }}>
          <T variant="h3">{t('profile.language')}</T>
          <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
            <Chip label={t('profile.system')} selected={settings.language === 'system'} onPress={() => setSettings({ language: 'system' })} />
            <Chip label="Deutsch" selected={settings.language === 'de'} onPress={() => setSettings({ language: 'de' })} />
            <Chip label="English" selected={settings.language === 'en'} onPress={() => setSettings({ language: 'en' })} />
          </View>
          <Divider />
          <T variant="h3">{t('profile.theme')}</T>
          <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
            <Chip label={t('profile.system')} selected={settings.theme === 'system'} onPress={() => setSettings({ theme: 'system' })} />
            <Chip label={t('profile.dark')} selected={settings.theme === 'dark'} onPress={() => setSettings({ theme: 'dark' })} />
            <Chip label={t('profile.light')} selected={settings.theme === 'light'} onPress={() => setSettings({ theme: 'light' })} />
          </View>
        </Card>
      </Section>

      <Section title={t('profile.subscription')}>
        <T muted>{t('profile.subscriptionSoon')}</T>
      </Section>

      {confirm ? (
        <Card style={{ gap: spacing.md }}>
          <T>{t('profile.deleteConfirm')}</T>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Button title={t('common.cancel')} variant="ghost" onPress={() => setConfirm(false)} style={{ flex: 1 }} />
            <Button
              title={t('profile.deleteData')}
              variant="danger"
              onPress={() => {
                resetAll();
                router.replace('/onboarding');
              }}
              style={{ flex: 1 }}
            />
          </View>
        </Card>
      ) : (
        <Button title={t('profile.deleteData')} variant="danger" onPress={() => setConfirm(true)} />
      )}

      <View style={{ gap: spacing.xs }}>
        <T variant="small" faint>
          {t('profile.legal')}
        </T>
        <T variant="small" faint>
          {APP_NAME} · {t('profile.version')} {Constants.expoConfig?.version ?? '1.0.0'}
        </T>
      </View>
    </Screen>
  );
}
