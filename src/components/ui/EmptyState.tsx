// OfflineLedger — EmptyState: what a list shows before it has anything in it
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { darkColors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { fontWeight, typography } from '../../theme/typography';
import { Button } from './Button';
import { Icon } from './Icon';

interface EmptyStateProps {
  icon: string;
  title: string;
  hint: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ icon, title, hint, actionLabel, onAction }: EmptyStateProps) {
  return (
    <View style={styles.container}>
      <View style={styles.iconWrap}>
        <Icon name={icon} size={34} color={darkColors.accentText} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.hint}>{hint}</Text>
      {actionLabel && onAction && (
        <Button label={actionLabel} onPress={onAction} style={styles.action} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[10],
    paddingVertical: spacing[8],
  },
  iconWrap: {
    width: 76,
    height: 76,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: darkColors.accentTint,
  },
  title: {
    ...typography.h3,
    fontWeight: fontWeight.semibold,
    color: darkColors.textPrimary,
    textAlign: 'center',
    marginTop: spacing[4],
  },
  hint: {
    ...typography.bodyMedium,
    color: darkColors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginTop: spacing[1],
  },
  action: { marginTop: spacing[5] },
});
