// OfflineLedger — BalanceCard: white paper slip showing what is left to pay
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PaidBar } from './PaidBar';
import { Icon, Tap } from './ui';
import { darkColors, palette } from '../theme/colors';
import { typography, fontWeight } from '../theme/typography';
import { spacing, radius } from '../theme/spacing';
import { formatCurrency } from '../utils/formatters';

interface BalanceCardProps {
  totalBalance: number;
  totalAdvances: number;
  onEditTotal: () => void;
}

export function BalanceCard({
  totalBalance,
  totalAdvances,
  onEditTotal,
}: BalanceCardProps) {
  const remaining = totalBalance - totalAdvances;
  const overdrawn = totalBalance > 0 && remaining < 0;
  const hasTotal = totalBalance > 0;

  return (
    <View style={styles.card}>
      <Text style={[styles.label, overdrawn && styles.overLabel]}>
        {overdrawn
          ? 'Over the total by'
          : hasTotal
          ? 'Remaining to pay'
          : 'Paid so far'}
      </Text>
      <View style={styles.remainingRow}>
        <Text style={styles.currency}>PKR</Text>
        <Text
          style={[styles.remaining, overdrawn && styles.overText]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {formatCurrency(hasTotal ? Math.abs(remaining) : totalAdvances)}
        </Text>
      </View>

      {hasTotal && (
        <View style={styles.bar}>
          <PaidBar total={totalBalance} paid={totalAdvances} />
        </View>
      )}

      <View style={styles.breakdown}>
        <Tap
          onPress={onEditTotal}
          style={styles.stat}
          accessibilityLabel="Edit total balance"
          hitSlop={8}
        >
          <View style={styles.statLabelRow}>
            <Text style={styles.label}>Total agreed</Text>
            <Icon name="pencil-outline" size={14} color={palette.gray600} />
          </View>
          <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
            {formatCurrency(totalBalance)}
          </Text>
        </Tap>
        <View style={[styles.stat, styles.statEnd]}>
          <Text style={styles.label}>Advances paid</Text>
          <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
            {formatCurrency(totalAdvances)}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: darkColors.primary,
    marginHorizontal: spacing[4],
    marginTop: spacing[4],
    padding: spacing[5],
    borderRadius: radius.lg,
  },
  label: { ...typography.labelMedium, color: palette.gray600 },
  remainingRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing[2],
    marginTop: spacing[1],
  },
  currency: {
    ...typography.bodyLarge,
    fontWeight: fontWeight.medium,
    color: palette.gray600,
  },
  remaining: {
    ...typography.displayLarge,
    flexShrink: 1,
    color: palette.black,
    fontVariant: ['tabular-nums'],
  },
  overLabel: { color: palette.redInk, fontWeight: fontWeight.semibold },
  overText: { color: palette.redInk },
  bar: { marginTop: spacing[4] },
  breakdown: { flexDirection: 'row', gap: spacing[4], marginTop: spacing[5] },
  stat: { flex: 1, gap: 2 },
  statEnd: { alignItems: 'flex-end' },
  statLabelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[1] },
  statValue: {
    ...typography.h3,
    color: palette.black,
    fontVariant: ['tabular-nums'],
  },
});
