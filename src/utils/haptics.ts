// OfflineLedger — Haptic feedback
// Thin wrapper over the platform haptic effects in HapticsModule.kt. Follows the
// phone's own touch-feedback setting and does nothing where the module is missing.
import { NativeModules } from 'react-native';

export type HapticType =
  | 'selection' // moving between tabs, flipping a switch
  | 'tap' // pressing a button or key
  | 'press' // long press, or opening a destructive confirmation
  | 'success' // something was saved or unlocked
  | 'error'; // something was rejected

export function haptic(type: HapticType): void {
  try {
    NativeModules.HapticsModule?.perform(type);
  } catch {
    // Feedback is optional: never let it interrupt the action itself.
  }
}
