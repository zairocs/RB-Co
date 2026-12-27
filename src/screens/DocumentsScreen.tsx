// RB Co. — Documents Screen
// Two-column grid of a client's document photos, with a zoomable viewer.
import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  Alert,
  FlatList,
  ListRenderItem,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import ImageViewer from 'react-native-image-zoom-viewer';
import { Q } from '@nozbe/watermelondb';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DocumentThumb, GRID_GAP } from '../components/DocumentThumb';
import { BottomSheet } from '../components/BottomSheet';
import { CustomModal } from '../components/CustomModal';
import {
  Appear,
  Button,
  EmptyState,
  Fab,
  Field,
  IconButton,
  Sheet,
} from '../components/ui';
import { useImagePicker } from '../hooks/useImagePicker';
import { Document } from '../db/models/Document';
import { database, documentsCollection } from '../db';
import { deletePrivateFile, toImageUri } from '../utils/fileStorage';
import { darkColors } from '../theme/colors';
import { typography, fontWeight } from '../theme/typography';
import { spacing } from '../theme/spacing';
import { haptic } from '../utils/haptics';

interface DocumentsScreenProps {
  userId: string;
}

// ── Name the new documents ───────────────────────────────────────────────────

interface TitleSheetProps {
  visible: boolean;
  count: number;
  saving: boolean;
  onSave: (title: string) => void;
  onCancel: () => void;
}

function TitleSheet({ visible, count, saving, onSave, onCancel }: TitleSheetProps) {
  const [title, setTitle] = useState('');
  const titleRef = useRef<TextInput>(null);
  const several = count > 1;

  useEffect(() => {
    if (visible) setTitle('');
  }, [visible]);

  const handleSave = () => {
    if (!saving) onSave(title.trim() || 'Untitled');
  };

  return (
    <Sheet
      visible={visible}
      onClose={onCancel}
      title={several ? `Name these ${count} documents` : 'Name this document'}
      initialFocus={titleRef}
    >
      <Field
        label="Title (optional)"
        onChangeText={setTitle}
        placeholder={several ? 'CNIC' : 'CNIC front'}
        hint={several ? 'Each one gets a number after the title.' : undefined}
        ref={titleRef}
        maxLength={60}
        returnKeyType="done"
        onSubmitEditing={handleSave}
      />
      <Button
        label={several ? `Save ${count} documents` : 'Save document'}
        onPress={handleSave}
        loading={saving}
        feedback={null}
      />
    </Sheet>
  );
}

// ── Documents Screen ────────────────────────────────────────────────────────

const keyExtractor = (item: Document) => item.id;
const renderNothing = () => <View />;

export function DocumentsScreen({ userId }: DocumentsScreenProps) {
  const insets = useSafeAreaInsets();
  const [documents, setDocuments] = useState<Document[]>([]);
  // Nothing is drawn until the records are in, so a wrong figure never flashes up
  const [loaded, setLoaded] = useState(false);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [titleVisible, setTitleVisible] = useState(false);
  const [pendingPaths, setPendingPaths] = useState<string[]>([]);
  const [viewerVisible, setViewerVisible] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Document | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const subscription = documentsCollection
      .query(Q.where('user_id', userId))
      .observe()
      .subscribe(rows => {
        setDocuments(rows);
        setLoaded(true);
      });
    return () => subscription.unsubscribe();
  }, [userId]);

  // Picker copies to private storage, then we ask for a title
  const { pickFromCamera, pickFromGallery } = useImagePicker({
    subDir: `docs/${userId}`,
    multiple: true,
    onSuccess: privatePaths => {
      setPendingPaths(privatePaths);
      setTitleVisible(true);
    },
    onError: msg => Alert.alert('Could not add the photo', msg),
  });

  const handleSaveDocument = useCallback(
    async (title: string) => {
      if (pendingPaths.length === 0) return;
      setSaving(true);
      try {
        await database.write(async () => {
          // One batch, so either every document is saved or none is
          await database.batch(
            pendingPaths.map((path, i) =>
              documentsCollection.prepareCreate(record => {
                record.userId = userId;
                record.title =
                  pendingPaths.length > 1 ? `${title} ${i + 1}` : title;
                record.imagePath = path;
              }),
            ),
          );
        });
        haptic('success');
        // Forgotten first: closing the sheet deletes whatever is still pending
        setPendingPaths([]);
        setTitleVisible(false);
      } catch (err: any) {
        haptic('error');
        Alert.alert('Document not saved', err?.message ?? 'Please try again.');
      } finally {
        setSaving(false);
      }
    },
    [pendingPaths, userId],
  );

  // Cancelling the title also removes the files that were already copied
  const handleCancelTitle = useCallback(async () => {
    if (saving) return;
    setTitleVisible(false);
    setPendingPaths([]);
    await Promise.all(pendingPaths.map(deletePrivateFile));
  }, [pendingPaths, saving]);

  const handleDocPress = useCallback(
    (doc: Document) => {
      setViewerIndex(
        Math.max(
          0,
          documents.findIndex(d => d.id === doc.id),
        ),
      );
      setViewerVisible(true);
    },
    [documents],
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const file = deleteTarget.imagePath;
      await database.write(() => deleteTarget.destroyPermanently());
      if (file) await deletePrivateFile(file);
      haptic('success');
      setDeleteTarget(null);
    } catch (err) {
      console.warn('[DocumentsScreen] Delete doc error:', err);
      haptic('error');
    } finally {
      setDeleting(false);
    }
  }, [deleteTarget]);

  const renderItem: ListRenderItem<Document> = useCallback(
    ({ item }) => (
      <DocumentThumb
        document={item}
        onPress={handleDocPress}
        onLongPress={setDeleteTarget}
      />
    ),
    [handleDocPress],
  );

  const closeViewer = () => setViewerVisible(false);
  const viewed = documents[viewerIndex];
  const fabBottom = Math.max(insets.bottom, 12) + spacing[3];

  return (
    <View style={styles.screen}>
      {loaded && (
        <Appear style={styles.screen}>
          <FlatList
            data={documents}
            keyExtractor={keyExtractor}
            renderItem={renderItem}
            numColumns={2}
            columnWrapperStyle={styles.row}
            ListEmptyComponent={
              <EmptyState
                icon="documents-outline"
                title="No documents yet"
                hint="Add photos of a CNIC, contract or receipt to keep them with this client."
              />
            }
            ListFooterComponent={
              documents.length > 0 ? (
                <Text style={styles.footnote}>
                  Hold a document to delete it
                </Text>
              ) : null
            }
            contentContainerStyle={[
              styles.grid,
              { paddingBottom: fabBottom + 76 },
            ]}
            showsVerticalScrollIndicator={false}
            initialNumToRender={8}
          />
        </Appear>
      )}

      <Fab
        label="Add document"
        onPress={() => setSheetVisible(true)}
        bottom={fabBottom}
        loading={saving}
      />

      <BottomSheet
        visible={sheetVisible}
        onClose={() => setSheetVisible(false)}
        title="Add a document"
        actions={[
          {
            label: 'Take a photo',
            icon: 'camera-outline',
            onPress: pickFromCamera,
          },
          {
            label: 'Choose from gallery',
            icon: 'images-outline',
            onPress: pickFromGallery,
          },
        ]}
      />

      <TitleSheet
        visible={titleVisible}
        count={pendingPaths.length}
        saving={saving}
        onSave={handleSaveDocument}
        onCancel={handleCancelTitle}
      />

      <Modal
        visible={viewerVisible}
        animationType="fade"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={closeViewer}
      >
        <View style={styles.viewer}>
          <View
            style={[
              styles.viewerHeader,
              { paddingTop: insets.top + spacing[2] },
            ]}
          >
            <View style={styles.viewerText}>
              <Text style={styles.viewerTitle} numberOfLines={1}>
                {viewed?.title || 'Document'}
              </Text>
              <Text style={styles.viewerCount}>
                {viewerIndex + 1} of {documents.length}
              </Text>
            </View>
            <IconButton
              icon="close"
              label="Close document"
              filled
              onPress={closeViewer}
            />
          </View>
          <ImageViewer
            imageUrls={documents.map(doc => ({
              url: toImageUri(doc.imagePath) ?? '',
            }))}
            index={viewerIndex}
            onChange={idx => setViewerIndex(idx ?? 0)}
            enableSwipeDown
            onSwipeDown={closeViewer}
            onCancel={closeViewer}
            saveToLocalByLongPress={false}
            enableImageZoom
            backgroundColor={darkColors.background}
            renderIndicator={renderNothing}
            style={styles.viewerImage}
          />
        </View>
      </Modal>

      <CustomModal
        visible={!!deleteTarget}
        title="Delete this document?"
        variant="danger"
        message={
          deleteTarget
            ? `“${
                deleteTarget.title || 'Untitled'
              }” will be removed from this phone. This can't be undone.`
            : ''
        }
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: darkColors.background },
  grid: {
    flexGrow: 1,
    paddingHorizontal: spacing[4],
    paddingTop: spacing[4],
    gap: spacing[5],
  },
  row: { gap: GRID_GAP },
  footnote: {
    ...typography.bodySmall,
    color: darkColors.textSecondary,
    textAlign: 'center',
  },

  viewer: { flex: 1, backgroundColor: darkColors.background },
  viewerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingHorizontal: spacing[5],
    paddingBottom: spacing[3],
  },
  viewerText: { flex: 1 },
  viewerTitle: {
    ...typography.h3,
    fontWeight: fontWeight.semibold,
    color: darkColors.textPrimary,
  },
  viewerCount: { ...typography.bodySmall, color: darkColors.textSecondary },
  viewerImage: { flex: 1 },
});
