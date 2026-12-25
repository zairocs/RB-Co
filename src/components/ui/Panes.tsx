// OfflineLedger — Panes: swaps tab content the way pages change, old one out as new one comes in
import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { glide, motion } from '../../theme/motion';

interface PanesProps<T extends string> {
  /** Tab order, which decides the direction of travel */
  order: readonly T[];
  active: T;
  render: (id: T) => React.ReactNode;
}

export function Panes<T extends string>({
  order,
  active,
  render,
}: PanesProps<T>) {
  const [shown, setShown] = useState<{
    active: T;
    leaving: T | null;
    forward: boolean;
  }>({
    active,
    leaving: null,
    forward: true,
  });
  if (active !== shown.active) {
    setShown({
      active,
      leaving: shown.active,
      forward: order.indexOf(active) > order.indexOf(shown.active),
    });
  }

  useEffect(() => {
    if (!shown.leaving) return;
    const timer = setTimeout(
      () => setShown(prev => ({ ...prev, leaving: null })),
      motion.enter + 20,
    );
    return () => clearTimeout(timer);
  }, [shown.leaving, shown.active]);

  // The keys keep a pane mounted, with its scroll position, while it leaves
  const ids = shown.leaving ? [shown.leaving, shown.active] : [shown.active];
  return (
    <View style={styles.fill}>
      {ids.map(id => (
        <Pane key={id} leaving={id !== shown.active} forward={shown.forward}>
          {render(id)}
        </Pane>
      ))}
    </View>
  );
}

function Pane({
  leaving,
  forward,
  children,
}: {
  leaving: boolean;
  forward: boolean;
  children: React.ReactNode;
}) {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const animation = glide(progress, leaving ? 0 : 1);
    animation.start();
    return () => animation.stop();
  }, [leaving, progress]);

  // Comes in from the side of the tab that was tapped, and leaves towards the other
  const edge = forward === leaving ? -motion.shift : motion.shift;
  return (
    <Animated.View
      pointerEvents={leaving ? 'none' : 'auto'}
      style={[
        StyleSheet.absoluteFill,
        {
          opacity: progress,
          transform: [
            {
              translateX: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [edge, 0],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1, overflow: 'hidden' } });
