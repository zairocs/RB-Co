// RB Co. — SearchBar: the search box above a list
import React from 'react';
import { StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import { darkColors } from '../../theme/colors';
import { radius, spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { IconButton } from './Button';
import { Icon } from './Icon';

interface SearchBarProps extends TextInputProps {
  /** What is searched, for screen readers. */
  label: string;
  value: string;
  onChangeText: (text: string) => void;
}

export function SearchBar({ label, value, onChangeText, style, ...rest }: SearchBarProps) {
  return (
    <View style={[styles.bar, style]}>
      <Icon name="search" size={19} color={darkColors.textSecondary} />
      <TextInput
        style={styles.input}
        placeholderTextColor={darkColors.textSecondary}
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        returnKeyType="search"
        autoCapitalize="none"
        autoCorrect={false}
        cursorColor={darkColors.primary}
        selectionColor={darkColors.textSecondary}
        {...rest}
      />
      {value.length > 0 && (
        <IconButton
          icon="close"
          label="Clear search"
          size={32}
          onPress={() => onChangeText('')}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    height: 50,
    paddingLeft: spacing[4],
    paddingRight: spacing[2],
    borderRadius: radius.md,
    backgroundColor: darkColors.surface,
  },
  input: {
    ...typography.bodyMedium,
    flex: 1,
    height: '100%',
    padding: 0,
    color: darkColors.textPrimary,
  },
});
