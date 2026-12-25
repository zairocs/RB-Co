// OfflineLedger — Motion: one timing, curve and distance for everything that moves on screen.
// Pages, tabs, panels and dialogs all use these, so the app feels like one piece.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Animated, Easing } from 'react-native';

export const motion = {
  enter: 280,
  exit: 200,
  /** How far a page or panel drifts while it fades, in px */
  shift: 72,
  easing: Easing.out(Easing.cubic),
};

// ── The phone's "remove animations" setting ─────────────────────────────────

let reduceMotion = false;
const listeners = new Set<() => void>();
const setReduceMotion = (enabled: boolean) => {
  reduceMotion = enabled;
  listeners.forEach(notify => notify());
};
AccessibilityInfo.isReduceMotionEnabled()
  ?.then(setReduceMotion)
  .catch(() => {});
AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);

export const isReduceMotion = () => reduceMotion;

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
};
export const useReduceMotion = () =>
  useSyncExternalStore(subscribe, isReduceMotion);

// ── Helpers ─────────────────────────────────────────────────────────────────

export function glide(
  value: Animated.Value,
  toValue: number,
  duration = motion.enter,
) {
  return Animated.timing(value, {
    toValue,
    duration: reduceMotion ? 0 : duration,
    easing: motion.easing,
    useNativeDriver: true,
  });
}

/**
 * Keeps something on screen until it has finished animating out.
 * `progress` runs 0 to 1 when `visible` turns on, and back to 0 when it turns off.
 */
export function usePresence(visible: boolean) {
  const progress = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (!mounted) return;
    const duration = visible ? motion.enter : motion.exit;
    const animation = glide(progress, visible ? 1 : 0, duration);
    animation.start();
    // A timer, not the animation's callback: an interrupted animation must never leave an
    // invisible window behind that swallows every tap.
    const timer = visible
      ? undefined
      : setTimeout(() => setMounted(false), duration + 20);
    return () => {
      animation.stop();
      clearTimeout(timer);
    };
  }, [visible, mounted, progress]);

  return { mounted, progress };
}
