import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, Card, Chip, Screen, Stat, T } from '@/components/ui';
import { useApp } from '@/state/AppState';
import { spacing } from '@/theme/colors';

export default function Profile() {
  const { t, profile, settings, setSettings, resetAll } = useApp();
  const [confirm, setConfirm] = useState(false);

  return (
    <Screen title={t('profile.title')} showHeaderActions={false} onBack={() => router.back()}>
      {profile && (
        <Card>
          <T variant="label" muted>
            {t('profile.goal')}
          </T>
          <T variant="h2">{t(`goals.${profile.goal}`)}</T>
          <View style={{ flexDirection: 'row' }}>
            <Stat label={t('onboarding.weight')} value={`${profile.weightKg} kg`} />
            <Stat label={t('onboarding.height')} value={`${profile.heightCm} cm`} />
            <Stat label={t('onboarding.daysUnit')} value={`${profile.daysPerWeek}×`} />
          </View>
          {profile.sport !== 'none' && (
            <T muted>
              {t(`sports.${profile.sport}`)}
              {profile.position ? ` · ${profile.position}` : ''}
            </T>
          )}
          <Button title={t('profile.editProfile')} variant="ghost" icon="create-outline" onPress={() => router.push('/onboarding')} />
        </Card>
      )}

      <Card>
        <T variant="label" muted>
          {t('profile.language')}
        </T>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Chip label={t('profile.system')} selected={settings.language === 'system'} onPress={() => setSettings({ language: 'system' })} />
          <Chip label="Deutsch" selected={settings.language === 'de'} onPress={() => setSettings({ language: 'de' })} />
          <Chip label="English" selected={settings.language === 'en'} onPress={() => setSettings({ language: 'en' })} />
        </View>
        <T variant="label" muted>
          {t('profile.theme')}
        </T>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Chip label={t('profile.system')} selected={settings.theme === 'system'} onPress={() => setSettings({ theme: 'system' })} />
          <Chip label={t('profile.light')} selected={settings.theme === 'light'} onPress={() => setSettings({ theme: 'light' })} />
          <Chip label={t('profile.dark')} selected={settings.theme === 'dark'} onPress={() => setSettings({ theme: 'dark' })} />
        </View>
      </Card>

      <Card>
        <T variant="label" muted>
          {t('profile.subscription')}
        </T>
        <T muted>{t('profile.subscriptionSoon')}</T>
      </Card>

      <Card>
        {confirm ? (
          <>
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
          </>
        ) : (
          <Button title={t('profile.deleteData')} variant="danger" icon="trash-outline" onPress={() => setConfirm(true)} />
        )}
      </Card>

      <T variant="small" muted>
        {t('profile.legal')}
      </T>
      <T variant="small" muted>
        {t('profile.version')} {Constants.expoConfig?.version ?? '1.0.0'}
      </T>
    </Screen>
  );
}
