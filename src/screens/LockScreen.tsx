// OfflineLedger — Lock Screen: PIN pad and fingerprint unlock
import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  Animated,
  AppState,
  Image,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ReactNativeBiometrics from 'react-native-biometrics';
import { useAuthStore } from '../store/useAuthStore';
import { CustomModal } from '../components/CustomModal';
import { Appear, Icon, Tap } from '../components/ui';
import { darkColors, palette } from '../theme/colors';
import { typography, fontWeight } from '../theme/typography';
import { glide, motion } from '../theme/motion';
import { radius, spacing } from '../theme/spacing';
import { haptic } from '../utils/haptics';

function getBiometricsInstance() {
  try {
    const BiometricsClass =
      (ReactNativeBiometrics as any)?.default || ReactNativeBiometrics;
    if (typeof BiometricsClass === 'function') {
      return new BiometricsClass({ allowDeviceCredentials: false });
    }
  } catch (e) {
    console.warn('[LockScreen] Biometrics initialization skipped:', e);
  }
  return null;
}

type LockMode = 'unlock' | 'setup' | 'confirm';
const PIN_LENGTH = 4;
const GRANTED_BEAT = 180;

// ── PIN cells ───────────────────────────────────────────────────────────────

type CellState = 'normal' | 'error' | 'granted';

function PinCells({
  count,
  state,
  shake,
}: {
  count: number;
  state: CellState;
  shake: Animated.Value;
}) {
  const translateX = shake.interpolate({
    inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1],
    outputRange: [0, -14, 14, -14, 14, 0],
  });
  return (
    <Animated.View
      style={[styles.cells, { transform: [{ translateX }] }]}
      accessible
      accessibilityLabel={`${count} of ${PIN_LENGTH} digits entered`}
    >
      {Array.from({ length: PIN_LENGTH }, (_, i) => (
        <View
          key={i}
          style={[
            styles.cell,
            i === count && styles.cellNext,
            state === 'error' && styles.cellError,
            state === 'granted' && styles.cellGranted,
          ]}
        >
          {i < count && (
            <Appear
              scale={0.3}
              style={[styles.dot, state === 'granted' && styles.dotGranted]}
            >
              {null}
            </Appear>
          )}
        </View>
      ))}
    </Animated.View>
  );
}

// ── Number pad ──────────────────────────────────────────────────────────────

const ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['bio', '0', 'back'],
];

interface NumberPadProps {
  onDigit: (digit: string) => void;
  onBackspace: () => void;
  /** Omitted when fingerprint unlock isn't available */
  onBiometric?: () => void;
  disabled: boolean;
}

function NumberPad({
  onDigit,
  onBackspace,
  onBiometric,
  disabled,
}: NumberPadProps) {
  const { height } = useWindowDimensions();
  const keyStyle = { height: height < 700 ? 54 : 66 };

  const renderKey = (key: string) => {
    if (key === 'bio' && !onBiometric)
      return <View key={key} style={[styles.key, keyStyle]} />;
    if (key === 'bio' || key === 'back') {
      const bio = key === 'bio';
      return (
        <Tap
          key={key}
          instant
          scaleTo={0.94}
          disabled={disabled}
          style={[styles.key, keyStyle, bio && styles.bioKey]}
          onPress={bio ? onBiometric : onBackspace}
          accessibilityLabel={bio ? 'Unlock with fingerprint' : 'Delete digit'}
        >
          <Icon
            name={bio ? 'finger-print' : 'backspace-outline'}
            size={27}
            color={bio ? darkColors.accentText : darkColors.textPrimary}
          />
        </Tap>
      );
    }
    return (
      <Tap
        key={key}
        instant
        scaleTo={0.94}
        disabled={disabled}
        style={[styles.key, styles.digitKey, keyStyle]}
        onPress={() => onDigit(key)}
      >
        <Text style={styles.digit} maxFontSizeMultiplier={1.2}>
          {key}
        </Text>
      </Tap>
    );
  };

  return (
    <View style={styles.pad}>
      {ROWS.map(row => (
        <View key={row[0]} style={styles.padRow}>
          {row.map(renderKey)}
        </View>
      ))}
    </View>
  );
}

// ── Lock Screen ───────────────────────────────────────────────────────────────

export function LockScreen() {
  const insets = useSafeAreaInsets();
  const {
    isPinSet,
    setPin,
    verifyPin,
    unlock,
    isBiometricEnabled,
    setBiometricEnabled,
    biometricUnlock,
  } = useAuthStore();

  const [mode, setMode] = useState<LockMode>(isPinSet ? 'unlock' : 'setup');
  const [pin, setPinDigits] = useState('');
  const [setupPin, setSetupPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [granted, setGranted] = useState(false);
  const [biometricAvail, setBioAvail] = useState(false);
  // The chosen PIN, held while we ask about fingerprint unlock
  const [newPin, setNewPin] = useState<string | null>(null);

  // Always the latest digits, so fast typing never drops one between renders
  const pinRef = useRef('');
  const shakeAnim = useRef(new Animated.Value(0)).current;

  const updatePin = useCallback((next: string) => {
    pinRef.current = next;
    setPinDigits(next);
  }, []);

  // Show the filled cells and "Unlocked" for a beat, then open the app
  const leave = useRef(new Animated.Value(0)).current;
  const finishUnlock = useCallback(
    (open: () => void) => {
      haptic('success');
      setGranted(true);
      setTimeout(() => glide(leave, 1, motion.exit).start(), GRANTED_BEAT);
      // On a timer of its own, so the app opens even if the animation is interrupted
      setTimeout(open, GRANTED_BEAT + motion.exit);
    },
    [leave],
  );

  // ── Check biometric availability ─────────────────────────────────────────
  useEffect(() => {
    const instance = getBiometricsInstance();
    if (!instance) {
      setBioAvail(false);
      return;
    }
    instance
      .isSensorAvailable()
      .then(({ available }: { available: boolean }) => setBioAvail(available))
      .catch(() => setBioAvail(false));
  }, []);

  // ── Trigger biometric prompt ──────────────────────────────────────────────
  const triggerBiometric = useCallback(async () => {
    try {
      const instance = getBiometricsInstance();
      if (!instance) return;
      const { success } = await instance.simplePrompt({
        promptMessage: 'Unlock RB Co. with Fingerprint',
        cancelButtonText: 'Use PIN',
      });
      if (success) {
        finishUnlock(biometricUnlock);
      }
    } catch {
      // User cancelled or biometric failed — fall back to PIN
    }
  }, [biometricUnlock, finishUnlock]);

  // Auto-trigger if biometric is enabled
  useEffect(() => {
    if (mode === 'unlock' && biometricAvail && isBiometricEnabled && !granted) {
      triggerBiometric();
    }
  }, [mode, biometricAvail, isBiometricEnabled, granted, triggerBiometric]);

  // Re-trigger biometric prompt when app comes back to foreground (e.g. phone unlock)
  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextState => {
      if (
        nextState === 'active' &&
        mode === 'unlock' &&
        biometricAvail &&
        isBiometricEnabled &&
        !granted
      ) {
        triggerBiometric();
      }
    });
    return () => subscription.remove();
  }, [mode, biometricAvail, isBiometricEnabled, granted, triggerBiometric]);

  // ── Wrong PIN: shake, buzz and start again ───────────────────────────────
  const reject = useCallback(
    (message: string) => {
      haptic('error');
      setError(message);
      updatePin('');
      shakeAnim.setValue(0);
      Animated.timing(shakeAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }).start(() => shakeAnim.setValue(0));
    },
    [shakeAnim, updatePin],
  );

  const handleBackspace = useCallback(() => {
    updatePin(pinRef.current.slice(0, -1));
    setError('');
  }, [updatePin]);

  const handleDigit = useCallback(
    async (digit: string) => {
      if (busy || granted || pinRef.current.length >= PIN_LENGTH) return;

      const next = pinRef.current + digit;
      updatePin(next);
      setError('');
      if (next.length < PIN_LENGTH) return;

      setBusy(true);
      try {
        if (mode === 'setup') {
          setSetupPin(next);
          setMode('confirm');
          updatePin('');
        } else if (mode === 'confirm') {
          if (next !== setupPin) {
            setMode('setup');
            setSetupPin('');
            reject("The PINs didn't match. Choose a PIN again.");
          } else if (biometricAvail && !isBiometricEnabled) {
            // Ask first: saving the PIN opens the app and closes this screen
            setNewPin(next);
          } else {
            finishUnlock(() => setPin(next));
          }
        } else if (await verifyPin(next)) {
          finishUnlock(unlock);
        } else {
          reject('Wrong PIN. Try again.');
        }
      } finally {
        setBusy(false);
      }
    },
    [
      busy,
      granted,
      mode,
      setupPin,
      biometricAvail,
      isBiometricEnabled,
      setPin,
      verifyPin,
      unlock,
      updatePin,
      finishUnlock,
      reject,
    ],
  );

  const finishSetup = (enableBiometric: boolean) => {
    if (newPin === null) return;
    const chosen = newPin;
    setNewPin(null);
    if (enableBiometric) setBiometricEnabled(true);
    finishUnlock(() => setPin(chosen));
  };

  const titles: Record<LockMode, string> = {
    unlock: 'Enter your PIN',
    setup: 'Create a PIN',
    confirm: 'Enter it again',
  };
  const hints: Record<LockMode, string> = {
    unlock: 'Your ledger is locked',
    setup: 'You’ll use these 4 digits to open the app',
    confirm: 'Type the same 4 digits to confirm',
  };

  return (
    <Animated.View
      style={[
        styles.screen,
        {
          opacity: leave.interpolate({
            inputRange: [0, 1],
            outputRange: [1, 0],
          }),
          transform: [
            {
              scale: leave.interpolate({
                inputRange: [0, 1],
                outputRange: [1, 1.04],
              }),
            },
          ],
        },
      ]}
    >
      <StatusBar
        barStyle="light-content"
        backgroundColor={darkColors.background}
        translucent
      />

      <View style={[styles.hero, { paddingTop: insets.top + spacing[6] }]}>
        {/* The highlighter stroke from the receipts */}
        <View style={styles.stroke} pointerEvents="none">
          {[0, 1, 2].map(i => (
            <Text key={i} style={styles.strokeText} allowFontScaling={false}>
              RB Co.
            </Text>
          ))}
        </View>

        <Appear y={16} style={styles.brand}>
          <Image source={require('../assets/logo.png')} style={styles.logo} />
          <Text style={styles.appName}>RB Co.</Text>
        </Appear>

        <View>
          <Appear key={granted ? 'granted' : mode} x={24}>
            <Text style={styles.title}>
              {granted ? 'Unlocked' : titles[mode]}
            </Text>
          </Appear>
          <Text
            style={[styles.message, !!error && styles.messageError]}
            accessibilityLiveRegion="polite"
          >
            {error || (granted ? 'Opening your ledger' : hints[mode])}
          </Text>
          <PinCells
            count={granted ? PIN_LENGTH : pin.length}
            state={granted ? 'granted' : error ? 'error' : 'normal'}
            shake={shakeAnim}
          />
        </View>
      </View>

      <Appear
        y={motion.shift}
        style={[
          styles.panel,
          { paddingBottom: Math.max(insets.bottom, 12) + spacing[4] },
        ]}
      >
        <NumberPad
          onDigit={handleDigit}
          onBackspace={handleBackspace}
          onBiometric={
            mode === 'unlock' && biometricAvail && isBiometricEnabled
              ? triggerBiometric
              : undefined
          }
          disabled={busy || granted}
        />
      </Appear>

      <CustomModal
        visible={newPin !== null}
        title="Unlock with your fingerprint?"
        icon="finger-print"
        variant="info"
        message="Open the app without typing your PIN. You can change this later in Settings."
        confirmText="Turn on"
        cancelText="Not now"
        onConfirm={() => finishSetup(true)}
        onCancel={() => finishSetup(false)}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: darkColors.background },
  hero: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: spacing[6],
    paddingBottom: spacing[8],
    overflow: 'hidden',
  },
  stroke: {
    position: 'absolute',
    top: '34%',
    left: '-30%',
    width: '160%',
    height: 92,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: 'rgba(91, 124, 255, 0.13)',
    transform: [{ rotate: '-24deg' }],
  },
  strokeText: {
    fontSize: 56,
    lineHeight: 70,
    letterSpacing: -1,
    fontWeight: fontWeight.bold,
    color: 'rgba(143, 168, 255, 0.13)',
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  logo: { width: 52, height: 52, borderRadius: 16 },
  appName: {
    ...typography.h2,
    fontWeight: fontWeight.bold,
    color: darkColors.textPrimary,
  },

  title: { ...typography.displaySmall, color: darkColors.textPrimary },
  message: {
    ...typography.bodyMedium,
    minHeight: 22,
    marginTop: spacing[1],
    color: darkColors.textSecondary,
  },
  messageError: { color: darkColors.over, fontWeight: fontWeight.medium },
  cells: { flexDirection: 'row', gap: spacing[3], marginTop: spacing[5] },
  cell: {
    flex: 1,
    height: 62,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: darkColors.border,
    backgroundColor: palette.gray850,
  },
  cellNext: { borderColor: darkColors.accentText },
  cellError: { borderColor: darkColors.over },
  cellGranted: { borderColor: darkColors.paid },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: darkColors.primary,
  },
  dotGranted: { backgroundColor: darkColors.paid },

  panel: {
    paddingTop: spacing[5],
    paddingHorizontal: spacing[5],
    borderTopLeftRadius: radius['2xl'],
    borderTopRightRadius: radius['2xl'],
    backgroundColor: palette.gray850,
  },
  pad: { gap: spacing[3] },
  padRow: { flexDirection: 'row', gap: spacing[3] },
  key: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
  },
  digitKey: { backgroundColor: '#2A2A2A' },
  bioKey: { backgroundColor: darkColors.accentTint },
  digit: {
    fontSize: 27,
    fontWeight: fontWeight.medium,
    color: darkColors.textPrimary,
  },
});
