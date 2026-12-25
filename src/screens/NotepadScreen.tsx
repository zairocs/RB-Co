// OfflineLedger — Notepad Screen
// Per-client freeform notepad that saves itself 500ms after typing stops.
import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Q } from '@nozbe/watermelondb';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardOverlap } from '../hooks/useKeyboardOverlap';
import { Icon } from '../components/ui';
import { Note } from '../db/models/Note';
import { database, notesCollection } from '../db';
import { darkColors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing } from '../theme/spacing';
import { formatDate, formatTime } from '../utils/formatters';

interface NotepadScreenProps {
  userId: string;
}

type SaveState = 'idle' | 'saving' | 'saved' | 'failed';

export function NotepadScreen({ userId }: NotepadScreenProps) {
  const insets = useSafeAreaInsets();
  const screenRef = useRef<View>(null);
  const keyboard = useKeyboardOverlap(screenRef);
  const [content, setContent] = useState('');
  const [lastEdited, setLastEdited] = useState<Date | null>(null);
  const [saveState, setSave] = useState<SaveState>('idle');
  const [loading, setLoading] = useState(true);

  const noteRef = useRef<Note | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef = useRef<string | null>(null); // Typed but not yet saved
  const mountedRef = useRef(true);

  const flush = useCallback(async () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    const note = noteRef.current;
    const text = pendingRef.current;
    if (!note || text === null) return;
    pendingRef.current = null;

    if (mountedRef.current) setSave('saving');
    try {
      await note.saveContent(text);
      if (!mountedRef.current) return;
      setLastEdited(note.updatedAt);
      if (pendingRef.current === null) setSave('saved');
    } catch (err) {
      console.warn('[NotepadScreen] Auto-save failed:', err);
      if (pendingRef.current === null) pendingRef.current = text;
      if (mountedRef.current) setSave('failed');
    }
  }, []);

  // Fetch the client's note, creating a blank one the first time
  useEffect(() => {
    mountedRef.current = true;

    const init = async () => {
      try {
        const rows = await notesCollection
          .query(Q.where('user_id', userId))
          .fetch();
        const note =
          rows[0] ??
          (await database.write(() =>
            notesCollection.create(r => {
              r.userId = userId;
              r.content = '';
            }),
          ));
        if (!mountedRef.current) return;
        noteRef.current = note;
        setContent(note.content ?? '');
        setLastEdited(note.content ? note.updatedAt : null);
      } catch (err) {
        console.warn('[NotepadScreen] Load failed:', err);
      } finally {
        if (mountedRef.current) setLoading(false);
      }
    };

    init();
    return () => {
      mountedRef.current = false;
      flush(); // Leaving right after typing must not lose the last words
    };
  }, [userId, flush]);

  const handleChange = useCallback(
    (text: string) => {
      setContent(text);
      setSave('idle');
      pendingRef.current = text;
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(flush, 500);
    },
    [flush],
  );

  if (loading) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <ActivityIndicator color={darkColors.primary} size="large" />
      </View>
    );
  }

  const status = {
    idle: lastEdited
      ? `Edited ${formatDate(lastEdited)}, ${formatTime(lastEdited)}`
      : 'Saves as you type',
    saving: 'Saving…',
    saved: 'Saved',
    failed: 'Not saved. Keep typing to try again.',
  }[saveState];

  return (
    <View ref={screenRef} style={[styles.screen, { paddingBottom: keyboard }]}>
      <TextInput
        style={styles.editor}
        value={content}
        onChangeText={handleChange}
        placeholder="Write anything about this client"
        placeholderTextColor={darkColors.textDisabled}
        accessibilityLabel="Client notes"
        multiline
        textAlignVertical="top"
        autoCapitalize="sentences"
        keyboardAppearance="dark"
        cursorColor={darkColors.primary}
        selectionColor={darkColors.textSecondary}
      />
      <View
        style={[
          styles.footer,
          { paddingBottom: spacing[3] + (keyboard > 0 ? 0 : insets.bottom) },
        ]}
      >
        <View style={styles.status}>
          {saveState === 'saved' && <Icon name="checkmark" size={16} />}
          <Text style={styles.footerText}>{status}</Text>
        </View>
        <Text style={styles.footerText}>
          {content.length.toLocaleString()} characters
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: darkColors.background },
  centered: { alignItems: 'center', justifyContent: 'center' },
  editor: {
    ...typography.bodyLarge,
    flex: 1,
    paddingHorizontal: spacing[5],
    paddingTop: spacing[5],
    paddingBottom: spacing[3],
    lineHeight: 27,
    color: darkColors.textPrimary,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[3],
    paddingHorizontal: spacing[5],
    paddingTop: spacing[3],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: darkColors.border,
  },
  status: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
  },
  footerText: { ...typography.bodySmall, color: darkColors.textSecondary },
});
