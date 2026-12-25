// OfflineLedger — CustomModal: confirmations and alerts
import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Button, Icon } from './ui';
import { darkColors } from '../theme/colors';
import { typography, fontWeight } from '../theme/typography';
import { usePresence } from '../theme/motion';
import { spacing, radius } from '../theme/spacing';
import { haptic, HapticType } from '../utils/haptics';

export type ModalVariant = 'danger' | 'warning' | 'error' | 'info' | 'success';

export interface CustomModalProps {
  visible: boolean;
  title: string;
  message: string;
  /** danger = confirms deleting something; error = reports that something failed */
  variant?: ModalVariant;
  /** Ionicons name; each variant has a sensible default */
  icon?: string;
  confirmText?: string;
  cancelText?: string | null;
  singleButton?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
  onDismiss?: () => void;
}

const VARIANTS: Record<
  ModalVariant,
  { icon: string; color: string; tint: string; feedback: HapticType }
> = {
  danger: {
    icon: 'trash-outline',
    color: darkColors.over,
    tint: darkColors.overTint,
    feedback: 'press',
  },
  warning: {
    icon: 'warning-outline',
    color: darkColors.warning,
    tint: 'rgba(251, 191, 36, 0.13)',
    feedback: 'press',
  },
  error: {
    icon: 'alert-circle-outline',
    color: darkColors.over,
    tint: darkColors.overTint,
    feedback: 'error',
  },
  info: {
    icon: 'information-circle-outline',
    color: darkColors.accentText,
    tint: darkColors.accentTint,
    feedback: 'selection',
  },
  success: {
    icon: 'checkmark-circle-outline',
    color: darkColors.paid,
    tint: darkColors.paidTint,
    feedback: 'success',
  },
};

export function CustomModal(props: CustomModalProps) {
  const { visible } = props;
  const { mounted, progress } = usePresence(visible);
  // Callers often clear the text as they close it, so keep the last words while it fades out
  const last = useRef(props);
  if (visible) last.current = props;
  const {
    title,
    message,
    variant = 'info',
    icon,
    confirmText,
    cancelText = 'Cancel',
    singleButton = false,
    loading = false,
    onConfirm,
    onCancel,
    onDismiss,
  } = last.current;
  const { icon: defaultIcon, color, tint, feedback } = VARIANTS[variant];
  const showCancel = !singleButton && cancelText !== null && !!onCancel;

  useEffect(() => {
    if (visible) haptic(feedback);
  }, [visible, feedback]);

  const handleDismiss = () => {
    if (loading || !visible) return;
    if (onCancel) onCancel();
    else onConfirm();
  };

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={handleDismiss}
      onDismiss={onDismiss}
    >
      <Animated.View
        style={[styles.overlay, { opacity: progress }]}
        pointerEvents={visible ? 'auto' : 'none'}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={handleDismiss}
          accessible={false}
        />
        <Animated.View
          style={[
            styles.dialog,
            {
              transform: [
                {
                  scale: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.92, 1],
                  }),
                },
              ],
            },
          ]}
          accessibilityViewIsModal
        >
          <View style={[styles.iconWrap, { backgroundColor: tint }]}>
            <Icon name={icon ?? defaultIcon} size={26} color={color} />
          </View>
          <Text style={styles.title}>{title}</Text>
          {!!message && <Text style={styles.message}>{message}</Text>}
          <View style={styles.actions}>
            {showCancel && (
              <Button
                label={cancelText ?? 'Cancel'}
                variant="secondary"
                onPress={onCancel!}
                disabled={loading}
                style={styles.action}
              />
            )}
            <Button
              label={confirmText ?? (variant === 'danger' ? 'Delete' : 'OK')}
              variant={variant === 'danger' ? 'danger' : 'primary'}
              onPress={onConfirm}
              loading={loading}
              style={styles.action}
            />
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[6],
    backgroundColor: darkColors.overlay,
  },
  dialog: {
    width: '100%',
    maxWidth: 380,
    padding: spacing[5],
    borderRadius: radius.xl,
    backgroundColor: darkColors.surface,
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 18,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...typography.h2,
    fontWeight: fontWeight.bold,
    color: darkColors.textPrimary,
    marginTop: spacing[4],
    textAlign: 'center',
  },
  message: {
    ...typography.bodyMedium,
    color: darkColors.textSecondary,
    lineHeight: 22,
    marginTop: spacing[2],
    textAlign: 'center',
  },
  actions: { flexDirection: 'row', gap: spacing[3], marginTop: spacing[6] },
  action: { flex: 1, paddingHorizontal: spacing[3] },
});
