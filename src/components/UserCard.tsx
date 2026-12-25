// OfflineLedger — UserCard: one client in the list
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Avatar } from './Avatar';
import { Appear, Icon, Tap } from './ui';
import { darkColors, palette } from '../theme/colors';
import { typography, fontWeight } from '../theme/typography';
import { spacing } from '../theme/spacing';
import { formatCompactCurrency } from '../utils/formatters';
import { User } from '../db/models/User';

interface UserCardProps {
  user: User;
  onPress: (user: User) => void;
  onLongPress: (user: User) => void;
  /** True while clients are being picked, when a tap selects instead of opening */
  selecting: boolean;
  selected: boolean;
}

export function UserCard({
  user,
  onPress,
  onLongPress,
  selecting,
  selected,
}: UserCardProps) {
  return (
    <Tap
      style={[styles.row, selected && styles.rowSelected]}
      onPress={() => onPress(user)}
      onLongPress={() => onLongPress(user)}
      delayLongPress={350}
      accessibilityState={selecting ? { selected } : undefined}
      accessibilityHint={selecting ? undefined : 'Hold to select'}
      feedback="selection"
      scaleTo={0.98}
    >
      {selected ? (
        <Appear scale={0.6} style={styles.check}>
          <Icon name="checkmark" size={26} color={palette.white} />
        </Appear>
      ) : (
        <Avatar
          name={user.name}
          avatarPath={user.avatarPath}
          size={48}
          enablePreview={false}
        />
      )}
      <View style={styles.body}>
        <View style={styles.info}>
          <Text style={styles.name} numberOfLines={1}>
            {user.name}
          </Text>
          <Text style={styles.detail} numberOfLines={1}>
            {user.phone}
          </Text>
          {!!user.cnic && (
            <Text style={styles.detail} numberOfLines={1}>
              {user.cnic}
            </Text>
          )}
        </View>
        <View style={styles.money}>
          <Text style={styles.amount} numberOfLines={1}>
            Rs {formatCompactCurrency(user.totalBalance ?? 0)}
          </Text>
          <Text style={styles.detail}>Total</Text>
        </View>
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[4],
    paddingLeft: spacing[5],
  },
  rowSelected: { backgroundColor: darkColors.accentTint },
  check: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: darkColors.accent,
  },
  // The divider starts at the text, so avatars read as one clean column
  body: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    minHeight: 76,
    paddingVertical: spacing[3],
    paddingRight: spacing[5],
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: darkColors.border,
  },
  info: { flex: 1, gap: 2 },
  name: {
    ...typography.bodyLarge,
    fontWeight: fontWeight.semibold,
    color: darkColors.textPrimary,
  },
  detail: {
    ...typography.bodySmall,
    color: darkColors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  money: { alignItems: 'flex-end', gap: 2 },
  amount: {
    ...typography.bodyLarge,
    fontWeight: fontWeight.semibold,
    fontVariant: ['tabular-nums'],
    color: darkColors.textPrimary,
  },
});
