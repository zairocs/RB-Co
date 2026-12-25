// OfflineLedger — DocumentThumb: one tile in the two-column documents grid
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Icon, Tap } from './ui';
import { Document } from '../db/models/Document';
import { toImageUri } from '../utils/fileStorage';
import { darkColors } from '../theme/colors';
import { typography, fontWeight } from '../theme/typography';
import { spacing, radius } from '../theme/spacing';
import { formatDate } from '../utils/formatters';

export const GRID_GAP = spacing[3];

interface DocumentThumbProps {
  document: Document;
  onPress: (doc: Document) => void;
  onLongPress: (doc: Document) => void;
}

export function DocumentThumb({ document, onPress, onLongPress }: DocumentThumbProps) {
  const { width } = useWindowDimensions();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const uri = toImageUri(document.imagePath);
  const tile = (width - spacing[4] * 2 - GRID_GAP) / 2;
  const title = document.title || 'Untitled';

  return (
    <Tap
      style={{ width: tile }}
      onPress={() => onPress(document)}
      onLongPress={() => onLongPress(document)}
      delayLongPress={400}
      scaleTo={0.97}
      accessibilityLabel={title}
      accessibilityHint="Opens the document. Hold to delete it."
    >
      <View style={[styles.imageWrap, { height: tile }]}>
        {uri && !error ? (
          <>
            <Image
              source={{ uri }}
              style={styles.image}
              resizeMode="cover"
              onLoadStart={() => setLoading(true)}
              onLoadEnd={() => setLoading(false)}
              onError={() => {
                setError(true);
                setLoading(false);
              }}
            />
            {loading && (
              <View style={styles.loading}>
                <ActivityIndicator color={darkColors.primary} size="small" />
              </View>
            )}
          </>
        ) : (
          <View style={styles.missing}>
            <Icon name="image-outline" size={30} color={darkColors.textSecondary} />
            <Text style={styles.meta}>Image missing</Text>
          </View>
        )}
      </View>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      <Text style={styles.meta}>{formatDate(document.createdAt)}</Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  imageWrap: {
    borderRadius: radius.md,
    backgroundColor: darkColors.surface,
    overflow: 'hidden',
  },
  image: { width: '100%', height: '100%' },
  loading: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: darkColors.surface,
  },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing[2] },
  title: {
    ...typography.labelLarge,
    fontWeight: fontWeight.semibold,
    color: darkColors.textPrimary,
    marginTop: spacing[2],
  },
  meta: { ...typography.bodySmall, color: darkColors.textSecondary },
});
