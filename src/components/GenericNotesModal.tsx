// OfflineLedger — General notes: a full-screen notepad that isn't tied to any client
import React, { useEffect, useState, useCallback } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  KeyboardAvoidingView,
  ListRenderItem,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Q } from '@nozbe/watermelondb';
import { Note } from '../db/models/Note';
import { database, notesCollection } from '../db';
import { CustomModal } from './CustomModal';
import { Appear, Button, EmptyState, Fab, IconButton, Tap } from './ui';
import { darkColors } from '../theme/colors';
import { typography, fontWeight } from '../theme/typography';
import { motion, usePresence } from '../theme/motion';
import { spacing, radius } from '../theme/spacing';
import { formatDateTimeDay } from '../utils/formatters';
import { haptic } from '../utils/haptics';

interface GenericNotesModalProps {
  visible: boolean;
  onClose: () => void;
}

const keyExtractor = (item: Note) => item.id;

export function GenericNotesModal({
  visible,
  onClose,
}: GenericNotesModalProps) {
  const insets = useSafeAreaInsets();
  const { mounted, progress } = usePresence(visible);
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);

  const [isEditing, setIsEditing] = useState(false);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Note | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [discardVisible, setDiscardVisible] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setLoading(true);
    const subscription = notesCollection
      .query(Q.where('user_id', 'generic'), Q.sortBy('updated_at', Q.desc))
      .observeWithColumns(['content', 'updated_at'])
      .subscribe(rows => {
        setNotes(rows);
        setLoading(false);
      });
    return () => subscription.unsubscribe();
  }, [visible]);

  const openEditor = useCallback((note: Note | null) => {
    setSelectedNote(note);
    setContent(note?.content ?? '');
    setSaveFailed(false);
    setIsEditing(true);
  }, []);

  const closeEditor = useCallback(() => {
    setDiscardVisible(false);
    setIsEditing(false);
    setSelectedNote(null);
    setContent('');
  }, []);

  const trimmed = content.trim();
  const changed = trimmed !== (selectedNote?.content ?? '').trim();

  const handleBack = () => {
    if (saving) return;
    if (!isEditing) onClose();
    else if (changed) setDiscardVisible(true);
    else closeEditor();
  };

  const handleSave = useCallback(async () => {
    setSaving(true);
    setSaveFailed(false);
    try {
      if (selectedNote) {
        // saveContent opens its own write. Wrapping it in database.write() deadlocks
        // the queue, and nothing in the app can save again until it restarts.
        await selectedNote.saveContent(trimmed);
      } else {
        await database.write(async () => {
          await notesCollection.create(r => {
            r.userId = 'generic';
            r.content = trimmed;
          });
        });
      }
      haptic('success');
      closeEditor();
    } catch (err) {
      console.warn('[GenericNotesModal] Save note error:', err);
      haptic('error');
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  }, [trimmed, selectedNote, closeEditor]);

  const handleConfirmDelete = useCallback(async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await database.write(() => deleteTarget.destroyPermanently());
      haptic('success');
      setDeleteTarget(null);
    } catch (err) {
      console.warn('[GenericNotesModal] Delete note error:', err);
      haptic('error');
    } finally {
      setDeleting(false);
    }
  }, [deleteTarget]);

  const renderItem: ListRenderItem<Note> = useCallback(
    ({ item }) => (
      <Tap
        style={styles.note}
        scaleTo={0.98}
        feedback="selection"
        onPress={() => openEditor(item)}
        onLongPress={() => setDeleteTarget(item)}
      >
        <View style={styles.noteBody}>
          <Text style={styles.noteText} numberOfLines={4}>
            {item.content}
          </Text>
          <Text style={styles.meta}>{formatDateTimeDay(item.updatedAt)}</Text>
        </View>
        <IconButton
          icon="trash-outline"
          label="Delete note"
          size={36}
          color={darkColors.textSecondary}
          feedback={null}
          onPress={() => setDeleteTarget(item)}
        />
      </Tap>
    ),
    [openEditor],
  );

  const bottom = Math.max(insets.bottom, 12) + spacing[3];

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={handleBack}
    >
      <Animated.View
        pointerEvents={visible ? 'auto' : 'none'}
        style={[
          styles.fill,
          {
            opacity: progress,
            transform: [
              {
                translateX: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [motion.shift, 0],
                }),
              },
            ],
          },
        ]}
      >
        <KeyboardAvoidingView
          style={[styles.screen, { paddingTop: insets.top }]}
          behavior="padding"
        >
          <View style={styles.header}>
            <IconButton
              icon={isEditing ? 'arrow-back' : 'close'}
              label={isEditing ? 'Back to notes' : 'Close notes'}
              onPress={handleBack}
            />
            <Text style={styles.title} numberOfLines={1}>
              {isEditing
                ? selectedNote
                  ? 'Edit note'
                  : 'New note'
                : 'General notes'}
            </Text>
            {isEditing && (
              <Button
                label="Save"
                onPress={handleSave}
                loading={saving}
                disabled={!trimmed || !changed}
                feedback={null}
                style={styles.save}
              />
            )}
          </View>

          {isEditing ? (
            <Appear key="editor" x={motion.shift} style={styles.fill}>
              <TextInput
                style={styles.editor}
                value={content}
                onChangeText={setContent}
                placeholder="Write a note"
                placeholderTextColor={darkColors.textDisabled}
                accessibilityLabel="Note"
                multiline
                textAlignVertical="top"
                autoFocus
                cursorColor={darkColors.primary}
                selectionColor={darkColors.textSecondary}
              />
              {(saveFailed || !!selectedNote) && (
                <Text
                  style={[
                    styles.meta,
                    styles.editorFooter,
                    { paddingBottom: bottom },
                  ]}
                >
                  {saveFailed
                    ? 'Not saved. Tap Save to try again.'
                    : `Edited ${formatDateTimeDay(selectedNote?.updatedAt)}`}
                </Text>
              )}
            </Appear>
          ) : loading ? (
            <View style={styles.centered}>
              <ActivityIndicator size="large" color={darkColors.primary} />
            </View>
          ) : (
            <Appear key="list" x={-motion.shift} style={styles.fill}>
              <FlatList
                data={notes}
                renderItem={renderItem}
                keyExtractor={keyExtractor}
                ListEmptyComponent={
                  <EmptyState
                    icon="reader-outline"
                    title="No general notes yet"
                    hint="Use these for reminders that don't belong to one client."
                  />
                }
                contentContainerStyle={[
                  styles.list,
                  { paddingBottom: bottom + 76 },
                ]}
                showsVerticalScrollIndicator={false}
              />
              <Fab
                label="New note"
                onPress={() => openEditor(null)}
                bottom={bottom}
              />
            </Appear>
          )}

          <CustomModal
            visible={!!deleteTarget}
            title="Delete this note?"
            variant="danger"
            message="This can't be undone."
            loading={deleting}
            onConfirm={handleConfirmDelete}
            onCancel={() => setDeleteTarget(null)}
          />
          <CustomModal
            visible={discardVisible}
            title="Discard your changes?"
            variant="warning"
            message="This note has changes that aren't saved."
            confirmText="Discard"
            cancelText="Keep editing"
            onConfirm={closeEditor}
            onCancel={() => setDiscardVisible(false)}
          />
        </KeyboardAvoidingView>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  screen: { flex: 1, backgroundColor: darkColors.background },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    minHeight: 60,
    paddingLeft: spacing[2],
    paddingRight: spacing[4],
  },
  title: {
    ...typography.h2,
    flex: 1,
    fontWeight: fontWeight.bold,
    color: darkColors.textPrimary,
  },
  save: { minHeight: 40, minWidth: 76, borderRadius: radius.full },
  list: { flexGrow: 1 },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing[2],
    marginLeft: spacing[5],
    paddingRight: spacing[3],
    paddingVertical: spacing[4],
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: darkColors.border,
  },
  noteBody: { flex: 1, gap: spacing[2] },
  noteText: {
    ...typography.bodyMedium,
    color: darkColors.textPrimary,
    lineHeight: 22,
  },
  meta: { ...typography.bodySmall, color: darkColors.textSecondary },
  editor: {
    ...typography.bodyLarge,
    flex: 1,
    paddingHorizontal: spacing[5],
    paddingTop: spacing[3],
    lineHeight: 27,
    color: darkColors.textPrimary,
  },
  editorFooter: { paddingHorizontal: spacing[5], paddingTop: spacing[3] },
});
