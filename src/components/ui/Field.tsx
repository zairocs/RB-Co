// OfflineLedger — Field: labelled text input with focus, hint and inline error
import React, { forwardRef, useState } from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { darkColors } from '../../theme/colors';
import { radius, spacing } from '../../theme/spacing';
import { fontWeight, typography } from '../../theme/typography';
import { INPUT_LIMITS } from '../../utils/formatters';
import { Icon } from './Icon';

/**
 * Prefer `defaultValue` + `onChangeText` over `value`. Writing the text back on every
 * keystroke can reorder fast typing (5000 -> 0500), which must never happen to an amount.
 * Use `value` only when the text is reformatted while typing (phone, CNIC).
 */
interface FieldProps extends TextInputProps {
  label: string;
  hint?: string;
  error?: string;
  /** Large figures for money entry, with a PKR prefix. */
  amount?: boolean;
}

export const Field = forwardRef<TextInput, FieldProps>(function FieldInput(
  { label, hint, error, amount = false, multiline, style, onFocus, onBlur, ...rest },
  ref,
) {
  const [focused, setFocused] = useState(false);

  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <View
        style={[
          styles.box,
          multiline && styles.boxMultiline,
          focused && styles.boxActive,
          !!error && styles.boxError,
        ]}
      >
        {amount && <Text style={styles.prefix}>PKR</Text>}
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          placeholderTextColor={darkColors.textDisabled}
          selectionColor={darkColors.textSecondary}
          cursorColor={darkColors.primary}
          keyboardType={amount ? 'decimal-pad' : undefined}
          maxLength={amount ? INPUT_LIMITS.amount : undefined}
          multiline={multiline}
          {...rest}
          style={[
            styles.input,
            amount && styles.inputAmount,
            multiline && styles.inputMultiline,
            style,
          ]}
          onFocus={e => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={e => {
            setFocused(false);
            onBlur?.(e);
          }}
        />
      </View>
      {error ? (
        <View style={styles.errorRow} accessibilityLiveRegion="polite">
          <Icon name="alert-circle-outline" size={16} color={darkColors.over} />
          <Text style={styles.error}>{error}</Text>
        </View>
      ) : (
        !!hint && <Text style={styles.hint}>{hint}</Text>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  label: {
    ...typography.labelMedium,
    color: darkColors.textSecondary,
    marginBottom: spacing[2],
  },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingHorizontal: spacing[4],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: darkColors.border,
    backgroundColor: darkColors.background,
  },
  boxMultiline: { alignItems: 'flex-start' },
  boxActive: { borderColor: darkColors.accentText },
  boxError: { borderColor: darkColors.over },
  prefix: {
    ...typography.labelLarge,
    color: darkColors.textSecondary,
    marginRight: spacing[3],
  },
  input: {
    flex: 1,
    ...typography.bodyMedium,
    fontSize: 16,
    color: darkColors.textPrimary,
    paddingVertical: spacing[3],
    paddingHorizontal: 0,
  },
  inputAmount: {
    fontSize: 22,
    fontWeight: fontWeight.semibold,
    fontVariant: ['tabular-nums'],
  },
  inputMultiline: { minHeight: 88, textAlignVertical: 'top' },
  hint: {
    ...typography.bodySmall,
    color: darkColors.textSecondary,
    lineHeight: 18,
    marginTop: spacing[2],
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    marginTop: spacing[2],
  },
  error: { ...typography.labelMedium, color: darkColors.over, flexShrink: 1 },
});
