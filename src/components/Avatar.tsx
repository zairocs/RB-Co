// OfflineLedger — Avatar: client photo or initials, with full-screen preview
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton, Tap } from './ui';
import { toImageUri } from '../utils/fileStorage';
import { getInitials, getAvatarColor } from '../utils/formatters';
import { darkColors } from '../theme/colors';
import { fontWeight, typography } from '../theme/typography';
import { spacing } from '../theme/spacing';

interface AvatarProps {
  name: string;
  avatarPath?: string | null;
  size?: number;
  onPress?: () => void;
  enablePreview?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Avatar({
  name,
  avatarPath,
  size = 72,
  onPress,
  enablePreview = true,
  style,
}: AvatarProps) {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [avatarPath]);

  const uri = toImageUri(avatarPath);
  const showImage = !!uri && !imageError;
  const canPreview = enablePreview && showImage;
  const shape = { width: size, height: size, borderRadius: size / 2 };

  const content = (
    <View
      style={[
        styles.container,
        shape,
        { backgroundColor: showImage ? darkColors.surface : getAvatarColor(name || '?') },
        style,
      ]}
    >
      {showImage ? (
        <>
          <Image
            source={{ uri }}
            style={shape}
            onLoadStart={() => setLoading(true)}
            onLoadEnd={() => setLoading(false)}
            onError={() => {
              setImageError(true);
              setLoading(false);
            }}
            resizeMode="cover"
          />
          {loading && (
            <ActivityIndicator style={StyleSheet.absoluteFill} color={darkColors.primary} />
          )}
        </>
      ) : (
        <Text style={[styles.initials, { fontSize: size * 0.36 }]}>
          {getInitials(name || '?')}
        </Text>
      )}
    </View>
  );

  // Plain view when there is nothing to do, so taps reach the row underneath.
  if (!onPress && !canPreview) return content;

  return (
    <>
      <Tap
        onPress={onPress ?? (() => setPreviewOpen(true))}
        accessibilityLabel={onPress ? 'Change photo' : `View photo of ${name}`}
      >
        {content}
      </Tap>

      {canPreview && (
        <Modal
          visible={previewOpen}
          transparent
          animationType="fade"
          statusBarTranslucent
          navigationBarTranslucent
          onRequestClose={() => setPreviewOpen(false)}
        >
          <View style={styles.preview}>
            <View style={[styles.previewHeader, { paddingTop: insets.top + spacing[2] }]}>
              <Text style={styles.previewName} numberOfLines={1}>
                {name}
              </Text>
              <IconButton
                icon="close"
                label="Close photo"
                filled
                onPress={() => setPreviewOpen(false)}
              />
            </View>
            <Image source={{ uri }} style={styles.previewImage} resizeMode="contain" />
          </View>
        </Modal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  initials: { fontWeight: fontWeight.semibold, color: darkColors.textPrimary },
  preview: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.94)' },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingHorizontal: spacing[5],
  },
  previewName: {
    ...typography.h3,
    flex: 1,
    color: darkColors.textPrimary,
    fontWeight: fontWeight.semibold,
  },
  previewImage: { flex: 1, margin: spacing[4] },
});
