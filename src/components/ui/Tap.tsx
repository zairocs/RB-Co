// OfflineLedger — Tap: the one pressable used everywhere (press scale + haptic)
import React, { useRef } from 'react';
import {
  Animated,
  Pressable,
  PressableProps,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { isReduceMotion } from '../../theme/motion';
import { haptic, HapticType } from '../../utils/haptics';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface TapProps extends Omit<PressableProps, 'style' | 'children'> {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Haptic played on press. Pass null when the action plays its own. */
  feedback?: HapticType | null;
  /** Play the haptic as the finger lands (keypads) instead of on release. */
  instant?: boolean;
  /** Scale while pressed. */
  scaleTo?: number;
}

export function Tap({
  children,
  style,
  feedback = 'tap',
  instant = false,
  scaleTo = 0.96,
  disabled,
  onPress,
  onPressIn,
  onPressOut,
  onLongPress,
  ...rest
}: TapProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const fade = useRef(new Animated.Value(1)).current;

  const animate = (pressed: boolean) => {
    Animated.parallel([
      Animated.spring(scale, {
        toValue: pressed && !isReduceMotion() ? scaleTo : 1,
        useNativeDriver: true,
        speed: 40,
        bounciness: pressed ? 0 : 6,
      }),
      Animated.timing(fade, {
        toValue: pressed ? 0.75 : 1,
        duration: pressed ? 60 : 140,
        useNativeDriver: true,
      }),
    ]).start();
  };

  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...rest}
      disabled={disabled}
      onPressIn={e => {
        animate(true);
        if (instant && feedback) haptic(feedback);
        onPressIn?.(e);
      }}
      onPressOut={e => {
        animate(false);
        onPressOut?.(e);
      }}
      onPress={
        onPress
          ? e => {
              if (!instant && feedback) haptic(feedback);
              onPress(e);
            }
          : undefined
      }
      onLongPress={onLongPress}
      style={[style, { opacity: disabled ? 0.45 : fade, transform: [{ scale }] }]}
    >
      {children}
    </AnimatedPressable>
  );
}
