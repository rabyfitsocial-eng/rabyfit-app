import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip, T } from '@/components/ui';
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
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      style={{ flex: 1, backgroundColor: colors.bg }}
    >
      {!coachIsLive() && (
        <View style={[styles.banner, { backgroundColor: colors.surfaceAlt }]}>
          <T variant="small" muted>
            {t('coach.demoNote')}
          </T>
        </View>
      )}
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
        renderItem={({ item }) => {
          const mine = item.role === 'user';
          return (
            <View
              style={[
                styles.bubble,
                mine
                  ? { alignSelf: 'flex-end', backgroundColor: colors.accent }
                  : { alignSelf: 'flex-start', backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 },
              ]}
            >
              <T style={mine ? { color: colors.onAccent } : undefined}>{item.text}</T>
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
      <View style={[styles.inputRow, { paddingBottom: insets.bottom + spacing.sm, borderTopColor: colors.border, backgroundColor: colors.surface }]}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder={t('coach.placeholder')}
          placeholderTextColor={colors.textMuted}
          onSubmitEditing={() => send(input)}
          returnKeyType="send"
          multiline
          style={[font.body, styles.input, { color: colors.text, backgroundColor: colors.surfaceAlt }]}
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
  banner: { padding: spacing.md, paddingHorizontal: spacing.lg },
  bubble: { maxWidth: '85%', padding: spacing.md, borderRadius: radius.md },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, padding: spacing.sm, borderTopWidth: 1 },
  input: { flex: 1, maxHeight: 120, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  send: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
