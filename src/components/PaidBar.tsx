// OfflineLedger — PaidBar: how much of the total is paid, with a red stretch for what went over it
import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { palette } from '../theme/colors';
import { isReduceMotion, motion } from '../theme/motion';

interface PaidBarProps {
  total: number;
  paid: number;
  height?: number;
}

export function PaidBar({ total, paid, height = 8 }: PaidBarProps) {
  const over = Math.max(0, paid - total);
  // Once over, the whole bar stands for everything paid, so both parts stay in proportion
  const scale = Math.max(total, paid, 1);
  const overShare = over > 0 ? Math.max(over / scale, 0.04) : 0;
  const paidShare = over > 0 ? 1 - overShare : Math.max(paid, 0) / scale;

  const paidWidth = useRef(new Animated.Value(0)).current;
  const overWidth = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isReduceMotion()) {
      paidWidth.setValue(paidShare);
      overWidth.setValue(overShare);
      return;
    }
    const grow = (value: Animated.Value, toValue: number, delay: number) =>
      Animated.timing(value, {
        toValue,
        delay,
        duration: motion.enter * 1.5,
        easing: motion.easing,
        useNativeDriver: false, // Widths can't run on the native side
      });
    const animation = Animated.parallel([
      grow(paidWidth, paidShare, 0),
      grow(overWidth, overShare, motion.enter),
    ]);
    animation.start();
    return () => animation.stop();
  }, [paidShare, overShare, paidWidth, overWidth]);

  const percent = (value: Animated.Value) =>
    value.interpolate({
      inputRange: [0, 1],
      outputRange: ['0%', '100%'],
      extrapolate: 'clamp',
    });
  const shape = { height, borderRadius: height / 2 };

  return (
    <View
      style={[styles.track, shape]}
      accessible
      accessibilityLabel={
        over > 0
          ? `The total is fully paid, and ${Math.round(
              (over / Math.max(total, 1)) * 100,
            )}% more on top`
          : `${Math.round(paidShare * 100)}% of the total has been paid`
      }
    >
      <Animated.View
        style={[styles.paid, shape, { width: percent(paidWidth) }]}
      />
      {over > 0 && (
        <Animated.View style={[styles.over, { width: percent(overWidth) }]} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    overflow: 'hidden',
    backgroundColor: palette.gray200,
  },
  paid: { backgroundColor: palette.blueInk },
  // The white edge marks where the total ends, so it doesn't rely on colour alone
  over: {
    borderLeftWidth: 3,
    borderLeftColor: palette.white,
    backgroundColor: palette.redInk,
  },
});
