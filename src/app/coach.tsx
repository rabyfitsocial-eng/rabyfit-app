import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { router } from 'expo-router';

import { Chip, IconButton, T } from '@/components/ui';
import { askCoach, coachIsLive } from '@/lib/coach';
import type { ChatMessage } from '@/lib/types';
import { useApp } from '@/state/AppState';
import { font, radius, spacing } from '@/theme/colors';

const CHIP_KEYS = ['shorter', 'pregame', 'sore', 'explosive'] as const;

export default function Coach() {
  const { t, lang, colors, chat, setChat, profile, plan } = useApp();
  const insets = useSafeAreaInsets();
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const intro: ChatMessage = { id: 'intro', role: 'assistant', text: t('coach.intro') };
  const messages = [intro, ...chat];

  const send = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || busy || !profile) return;
    const next: ChatMessage[] = [...chat, { id: `${Date.now()}`, role: 'user', text: trimmed }];
    setChat(next);
    setInput('');
    setBusy(true);
    try {
      const reply = await askCoach(next, { profile, plan, lang });
      setChat([...next, { id: `${Date.now()}a`, role: 'assistant', text: reply }]);
    } catch {
      setChat([...next, { id: `${Date.now()}e`, role: 'assistant', text: t('coach.error') }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={0}
      style={{ flex: 1, backgroundColor: colors.bg }}
    >
      <View style={[styles.header, { paddingTop: insets.top + spacing.md, borderBottomColor: colors.line }]}>
        <View style={[styles.avatar, { backgroundColor: colors.accent }]}>
          <Ionicons name="sparkles" size={18} color={colors.onAccent} />
        </View>
        <View style={{ flex: 1 }}>
          <T variant="h1">{t('coach.title')}</T>
          <T variant="label" muted>
            {coachIsLive() ? 'Online' : 'Demo'}
          </T>
        </View>
        <IconButton icon="close" label={t('common.done')} onPress={() => router.back()} />
      </View>
      {!coachIsLive() && (
        <View style={[styles.banner, { backgroundColor: colors.surface }]}>
          <T variant="small" muted>
            {t('coach.demoNote')}
          </T>
        </View>
      )}
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: spacing.xl, gap: spacing.xl }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
        renderItem={({ item }) => {
          const mine = item.role === 'user';
          return (
            <View
              style={[
                styles.bubble,
                mine
                  ? { alignSelf: 'flex-end', backgroundColor: colors.surfaceAlt, borderBottomRightRadius: 6 }
                  : { alignSelf: 'flex-start', paddingHorizontal: 0, maxWidth: '92%' },
              ]}
            >
              <T style={!mine ? { fontSize: 16, lineHeight: 24 } : undefined}>{item.text}</T>
            </View>
          );
        }}
        ListFooterComponent={
          busy ? (
            <View style={{ paddingVertical: spacing.md }}>
              <ActivityIndicator color={colors.accentText} />
            </View>
          ) : (
            <View style={{ gap: spacing.sm, paddingTop: spacing.md }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                {CHIP_KEYS.map((k) => (
                  <Chip key={k} label={t(`coach.chips.${k}`)} onPress={() => send(t(`coach.chips.${k}`))} />
                ))}
              </View>
              <T variant="small" muted>
                {t('coach.medical')}
              </T>
            </View>
          )
        }
      />
      <View style={[styles.inputRow, { paddingBottom: insets.bottom + spacing.md, borderTopColor: colors.line, backgroundColor: colors.bg }]}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder={t('coach.placeholder')}
          placeholderTextColor={colors.textMuted}
          onSubmitEditing={() => send(input)}
          returnKeyType="send"
          multiline
          style={[font.body, styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.line }]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Senden"
          onPress={() => send(input)}
          disabled={busy || !input.trim()}
          style={[styles.send, { backgroundColor: colors.accent, opacity: busy || !input.trim() ? 0.4 : 1 }]}
        >
          <Ionicons name="arrow-up" size={22} color={colors.onAccent} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.xl, paddingBottom: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  banner: { paddingVertical: spacing.sm, paddingHorizontal: spacing.xl },
  bubble: { maxWidth: '82%', paddingVertical: spacing.md, paddingHorizontal: spacing.lg, borderRadius: radius.lg },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth },
  input: { flex: 1, maxHeight: 120, minHeight: 48, borderRadius: 24, borderWidth: 1, paddingHorizontal: spacing.lg, paddingVertical: 13 },
  send: { width: 48, height: 48, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
