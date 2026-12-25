// OfflineLedger — Appear: fades and drifts its content in when it mounts.
// Give it a new `key` to replay it when the content is swapped.
import React, { useEffect, useRef } from 'react';
import { Animated, StyleProp, ViewStyle } from 'react-native';
import { glide } from '../../theme/motion';

interface AppearProps {
  children: React.ReactNode;
  /** Where it drifts in from, in px */
  x?: number;
  y?: number;
  /** Starting size, for things that pop in */
  scale?: number;
  style?: StyleProp<ViewStyle>;
}

export function Appear({
  children,
  x = 0,
  y = 0,
  scale = 1,
  style,
}: AppearProps) {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const animation = glide(progress, 1);
    animation.start();
    return () => animation.stop();
  }, [progress]);

  const from = (start: number, end: number) =>
    progress.interpolate({ inputRange: [0, 1], outputRange: [start, end] });
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [
            { translateX: from(x, 0) },
            { translateY: from(y, 0) },
            { scale: from(scale, 1) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
