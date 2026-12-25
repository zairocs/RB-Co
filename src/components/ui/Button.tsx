// OfflineLedger — Button, IconButton and floating action button
import React from 'react';
import { ActivityIndicator, StyleProp, StyleSheet, Text, ViewStyle } from 'react-native';
import { darkColors, palette } from '../../theme/colors';
import { radius, shadow, spacing } from '../../theme/spacing';
import { fontWeight, typography } from '../../theme/typography';
import { HapticType } from '../../utils/haptics';
import { Icon } from './Icon';
import { Tap } from './Tap';

type ButtonVariant = 'primary' | 'secondary' | 'danger';

const VARIANTS: Record<ButtonVariant, { bg: string; fg: string }> = {
  primary: { bg: darkColors.accent, fg: '#FFFFFF' },
  secondary: { bg: darkColors.surfaceVariant, fg: darkColors.textPrimary },
  danger: { bg: palette.redInk, fg: '#FFFFFF' },
};

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: string;
  loading?: boolean;
  disabled?: boolean;
  feedback?: HapticType | null;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  feedback,
  style,
}: ButtonProps) {
  const { bg, fg } = VARIANTS[variant];
  return (
    <Tap
      onPress={onPress}
      disabled={disabled || loading}
      feedback={feedback}
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={[styles.button, { backgroundColor: bg }, style]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <>
          {icon && <Icon name={icon} size={19} color={fg} />}
          <Text style={[styles.buttonText, { color: fg }]} numberOfLines={1}>
            {label}
          </Text>
        </>
      )}
    </Tap>
  );
}

interface IconButtonProps {
  icon: string;
  /** Read out by screen readers, since the button has no visible text. */
  label: string;
  onPress: () => void;
  size?: number;
  filled?: boolean;
  color?: string;
  feedback?: HapticType | null;
}

export function IconButton({
  icon,
  label,
  onPress,
  size = 40,
  filled = false,
  color = darkColors.textPrimary,
  feedback,
}: IconButtonProps) {
  return (
    <Tap
      onPress={onPress}
      feedback={feedback}
      scaleTo={0.9}
      hitSlop={size < 44 ? (44 - size) / 2 + 2 : 4}
      accessibilityLabel={label}
      style={[
        styles.iconButton,
        { width: size, height: size },
        filled && styles.iconButtonFilled,
      ]}
    >
      <Icon name={icon} size={Math.round(size * 0.52)} color={color} />
    </Tap>
  );
}

interface FabProps {
  label: string;
  onPress: () => void;
  bottom: number;
  loading?: boolean;
}

export function Fab({ label, onPress, bottom, loading = false }: FabProps) {
  return (
    <Tap
      onPress={onPress}
      disabled={loading}
      scaleTo={0.92}
      accessibilityLabel={label}
      style={[styles.fab, { bottom }]}
    >
      {loading ? (
        <ActivityIndicator color={palette.white} />
      ) : (
        <Icon name="add" size={30} color={palette.white} />
      )}
    </Tap>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[2],
    paddingHorizontal: spacing[5],
    borderRadius: radius.md,
  },
  buttonText: { ...typography.labelLarge, fontWeight: fontWeight.semibold },
  iconButton: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
  },
  iconButtonFilled: { backgroundColor: darkColors.surface },
  fab: {
    position: 'absolute',
    right: spacing[5],
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: darkColors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.md,
  },
});
