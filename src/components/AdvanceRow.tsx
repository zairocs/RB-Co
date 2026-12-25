// OfflineLedger — AdvanceRow: one ledger line. What and when on the left, how much on the right.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Icon, IconButton, Tap } from './ui';
import { AdvanceEntry } from '../db/models/AdvanceEntry';
import { darkColors } from '../theme/colors';
import { typography, fontWeight } from '../theme/typography';
import { radius, spacing } from '../theme/spacing';
import { formatDate, formatTime, formatCurrency } from '../utils/formatters';

interface AdvanceRowProps {
  entry: AdvanceEntry;
  /** How much of this payment went over the agreed total; 0 for a regular one */
  overBy?: number;
  onDelete: (entry: AdvanceEntry) => void;
}

export function AdvanceRow({ entry, overBy = 0, onDelete }: AdvanceRowProps) {
  const over = overBy > 0;
  return (
    <Tap
      style={[styles.row, over && styles.rowOver]}
      accessibilityRole="none"
      onLongPress={() => onDelete(entry)}
      delayLongPress={350}
      scaleTo={0.99}
    >
      <View style={[styles.tile, over && styles.tileOver]}>
        <Icon
          name={over ? 'trending-up' : 'checkmark'}
          size={20}
          color={over ? darkColors.over : darkColors.paid}
        />
      </View>
      <View style={styles.main}>
        <Text style={styles.description} numberOfLines={2}>
          {entry.description || 'Advance payment'}
        </Text>
        <Text style={styles.date}>
          {formatDate(entry.createdAt)}, {formatTime(entry.createdAt)}
        </Text>
        {over && (
          <Text style={styles.overNote}>
            {overBy < entry.amount
              ? `${formatCurrency(overBy)} of this is over the total`
              : 'Over the total'}
          </Text>
        )}
      </View>
      <Text
        style={[styles.amount, over && styles.amountOver]}
        numberOfLines={1}
      >
        {formatCurrency(entry.amount)}
      </Text>
      <IconButton
        icon="trash-outline"
        label="Delete advance"
        size={36}
        color={darkColors.textSecondary}
        feedback={null}
        onPress={() => onDelete(entry)}
      />
    </Tap>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    marginHorizontal: spacing[4],
    marginBottom: spacing[2],
    paddingLeft: spacing[3],
    paddingRight: spacing[1],
    paddingVertical: spacing[3],
    borderRadius: radius.md + 2,
    backgroundColor: darkColors.surface,
  },
  rowOver: { backgroundColor: darkColors.overTint },
  tile: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: darkColors.paidTint,
  },
  tileOver: { backgroundColor: darkColors.overTint },
  overNote: { ...typography.labelMedium, color: darkColors.over },
  amountOver: { color: darkColors.over },
  main: { flex: 1, gap: 2 },
  description: {
    ...typography.bodyMedium,
    color: darkColors.textPrimary,
    lineHeight: 21,
  },
  date: { ...typography.bodySmall, color: darkColors.textSecondary },
  amount: {
    ...typography.bodyLarge,
    fontWeight: fontWeight.semibold,
    fontVariant: ['tabular-nums'],
    color: darkColors.textPrimary,
    flexShrink: 0,
  },
});
