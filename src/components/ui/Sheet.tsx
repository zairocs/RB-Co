// OfflineLedger — Sheet: bottom panel used by every form, picker and receipt
import React, { useEffect, useRef } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { darkColors } from '../../theme/colors';
import { usePresence } from '../../theme/motion';
import { radius, spacing } from '../../theme/spacing';
import { fontWeight, typography } from '../../theme/typography';
import { IconButton } from './Button';

interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  /**
   * Field to start typing in. Use this instead of `autoFocus`, which runs before the panel's
   * window is ready: the field looks selected but Android doesn't bring up the keyboard.
   */
  initialFocus?: React.RefObject<TextInput | null>;
  children: React.ReactNode;
}

export function Sheet({
  visible,
  onClose,
  title,
  subtitle,
  initialFocus,
  children,
}: SheetProps) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { mounted, progress } = usePresence(visible);
  const offset = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [260, 0],
  });

  const focusTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  useEffect(() => () => clearTimeout(focusTimer.current), [visible]);
  const handleShow = () => {
    if (!initialFocus) return;
    // Shown, but the window gets input focus a moment later
    focusTimer.current = setTimeout(() => initialFocus.current?.focus(), 120);
  };

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
      onShow={handleShow}
    >
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <Animated.View style={[styles.backdrop, { opacity: progress }]}>
          <Pressable
            style={styles.backdropPress}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close"
          />
        </Animated.View>
        <Animated.View
          pointerEvents={visible ? 'auto' : 'none'}
          style={[
            styles.sheet,
            {
              maxHeight: height * 0.9,
              opacity: progress,
              transform: [{ translateY: offset }],
            },
          ]}
        >
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={styles.title}>{title}</Text>
              {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
            </View>
            <IconButton icon="close" label="Close" onPress={onClose} />
          </View>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={[
              styles.content,
              {
                paddingBottom: Math.max(insets.bottom, spacing[3]) + spacing[4],
              },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: darkColors.overlay },
  backdropPress: { flex: 1 },
  sheet: {
    backgroundColor: darkColors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    flexShrink: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingTop: spacing[5],
    paddingLeft: spacing[5],
    paddingRight: spacing[3],
    paddingBottom: spacing[4],
    gap: spacing[3],
  },
  headerText: { flex: 1, gap: spacing[1], paddingTop: spacing[1] },
  title: {
    ...typography.h2,
    fontWeight: fontWeight.bold,
    color: darkColors.textPrimary,
  },
  subtitle: {
    ...typography.bodyMedium,
    color: darkColors.textSecondary,
    lineHeight: 21,
  },
  scroll: { flexGrow: 0 },
  content: { paddingHorizontal: spacing[5], gap: spacing[4] },
});
