// OfflineLedger — BottomSheet: a Sheet that offers a short list of actions
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Icon, Sheet, Tap } from './ui';
import { darkColors } from '../theme/colors';
import { typography, fontWeight } from '../theme/typography';
import { motion } from '../theme/motion';
import { spacing } from '../theme/spacing';

export interface BottomSheetAction {
  label: string;
  icon: string;
  onPress: () => void;
  disabled?: boolean;
}

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  actions: BottomSheetAction[];
}

export function BottomSheet({ visible, onClose, title, subtitle, actions }: BottomSheetProps) {
  return (
    <Sheet visible={visible} onClose={onClose} title={title} subtitle={subtitle}>
      <View>
        {actions.map(action => (
          <Tap
            key={action.label}
            style={styles.row}
            disabled={action.disabled}
            scaleTo={0.98}
            onPress={() => {
              onClose();
              // Let the sheet close before the camera or gallery opens over it
              setTimeout(action.onPress, motion.exit + 60);
            }}
          >
            <Icon name={action.icon} size={24} color={darkColors.accentText} />
            <Text style={styles.label}>{action.label}</Text>
            <Icon name="chevron-forward" size={18} color={darkColors.textDisabled} />
          </Tap>
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 60,
    gap: spacing[4],
  },
  label: {
    ...typography.bodyLarge,
    flex: 1,
    fontWeight: fontWeight.medium,
    color: darkColors.textPrimary,
  },
});
