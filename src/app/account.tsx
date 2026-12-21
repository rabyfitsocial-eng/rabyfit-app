import { router } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { Button, Card, Chip, Screen, T } from '@/components/ui';
import { useApp } from '@/state/AppState';
import { font, radius, spacing } from '@/theme/colors';

/** Anmelden, Registrieren, Abmelden und Konto löschen. Ohne Konto funktioniert die App weiter lokal. */
export default function Account() {
  const { t, colors, cloudAvailable, account, syncStatus, signIn, signUp, signOut, deleteAccount } = useApp();
  const [mode, setMode] = useState<'signin' | 'signup'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const input = [font.body, { color: colors.text, backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: spacing.lg, height: 56 }];

  if (!cloudAvailable) {
    return (
      <Screen onBack={() => router.back()} showHeaderActions={false} title={t('account.title')}>
        <T muted>{t('account.notConfigured')}</T>
      </Screen>
    );
  }

  if (account) {
    return (
      <Screen onBack={() => router.back()} showHeaderActions={false} title={t('account.title')}>
        <Card style={{ gap: spacing.sm }}>
          <T variant="label" muted>
            {t('account.signedInAs')}
          </T>
          <T variant="h3">{account.email}</T>
          <T variant="small" muted>
            {t(`account.sync.${syncStatus}`)}
          </T>
        </Card>
        <T variant="small" muted>
          {t('account.whatIsSaved')}
        </T>
        <Button title={t('account.signOut')} variant="secondary" onPress={() => signOut()} />
        <Card style={{ gap: spacing.md }}>
          <T variant="h3">{t('account.deleteTitle')}</T>
          <T variant="small" muted>
            {t('account.deleteText')}
          </T>
          {confirmDelete ? (
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Button title={t('common.cancel')} variant="ghost" onPress={() => setConfirmDelete(false)} style={{ flex: 1 }} />
              <Button
                title={t('account.deleteConfirm')}
                variant="danger"
                style={{ flex: 1 }}
                onPress={async () => {
                  setBusy(true);
                  const err = await deleteAccount();
                  setBusy(false);
                  if (err) setMsg(t('account.error', { msg: err }));
                  else router.replace('/onboarding');
                }}
              />
            </View>
          ) : (
            <Button title={t('account.delete')} variant="danger" disabled={busy} onPress={() => setConfirmDelete(true)} />
          )}
        </Card>
        {msg && <T variant="small">{msg}</T>}
      </Screen>
    );
  }

  const valid = /.+@.+\..+/.test(email) && password.length >= 8;
  return (
    <Screen onBack={() => router.back()} showHeaderActions={false} title={t('account.title')}>
      <T muted>{t('account.intro')}</T>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <Chip label={t('account.signUp')} selected={mode === 'signup'} onPress={() => setMode('signup')} />
        <Chip label={t('account.signIn')} selected={mode === 'signin'} onPress={() => setMode('signin')} />
      </View>
      <TextInput
        accessibilityLabel={t('account.email')}
        placeholder={t('account.email')}
        placeholderTextColor={colors.textFaint}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        style={input}
      />
      <TextInput
        accessibilityLabel={t('account.password')}
        placeholder={t('account.password')}
        placeholderTextColor={colors.textFaint}
        secureTextEntry
        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
        value={password}
        onChangeText={setPassword}
        style={input}
      />
      {mode === 'signup' && (
        <T variant="small" faint>
          {t('account.passwordHint')}
        </T>
      )}
      <Button
        title={mode === 'signup' ? t('account.signUp') : t('account.signIn')}
        disabled={!valid || busy}
        onPress={async () => {
          setBusy(true);
          setMsg(null);
          const err = mode === 'signup' ? await signUp(email.trim(), password) : await signIn(email.trim(), password);
          setBusy(false);
          if (err) setMsg(t('account.error', { msg: err }));
          else if (mode === 'signup') setMsg(t('account.checkMail'));
        }}
      />
      {msg && (
        <Card>
          <T>{msg}</T>
        </Card>
      )}
      <T variant="small" faint>
        {t('account.privacy')}
      </T>
    </Screen>
  );
}
