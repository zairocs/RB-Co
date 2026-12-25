// OfflineLedger — Settings Screen
// Backup/restore, PIN management, Fingerprint setup, and App Info.
import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ReactNativeBiometrics from 'react-native-biometrics';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../store/useAuthStore';
import { exportBackup, restoreBackup } from '../utils/exportBackup';
import { restartApp } from '../utils/restartApp';
import { CustomModal, ModalVariant } from '../components/CustomModal';
import { Icon, Tap } from '../components/ui';
import { storage, StorageKeys } from '../utils/storage';
import { formatDate, formatTime } from '../utils/formatters';
import { haptic } from '../utils/haptics';
import { darkColors } from '../theme/colors';
import { typography, fontWeight } from '../theme/typography';
import { spacing, radius, tabBarClearance } from '../theme/spacing';

function getBiometricsInstance() {
  try {
    const BiometricsClass = (ReactNativeBiometrics as any)?.default || ReactNativeBiometrics;
    if (typeof BiometricsClass === 'function') {
      return new BiometricsClass({ allowDeviceCredentials: false });
    }
  } catch (e) {
    console.warn('[SettingsScreen] Biometrics initialization skipped:', e);
  }
  return null;
}

// ── Rows ────────────────────────────────────────────────────────────────────

const TINTS = {
  blue: { fg: darkColors.accentText, bg: darkColors.accentTint },
  green: { fg: darkColors.paid, bg: darkColors.paidTint },
  plain: { fg: darkColors.textPrimary, bg: darkColors.surfaceVariant },
};

interface SettingRowProps {
  icon: string;
  tint?: keyof typeof TINTS;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  right?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  last?: boolean;
}

function SettingRow({
  icon,
  tint = 'plain',
  title,
  subtitle,
  onPress,
  right,
  loading = false,
  disabled = false,
  last = false,
}: SettingRowProps) {
  const body = (
    <>
      <View style={[styles.rowIcon, { backgroundColor: TINTS[tint].bg }]}>
        <Icon name={icon} size={20} color={TINTS[tint].fg} />
      </View>
      <View style={[styles.rowBody, !last && styles.rowDivider]}>
        <View style={styles.rowText}>
          <Text style={styles.rowTitle}>{title}</Text>
          {!!subtitle && <Text style={styles.rowSubtitle}>{subtitle}</Text>}
        </View>
        {loading ? (
          <ActivityIndicator size="small" color={darkColors.primary} />
        ) : (
          right ??
          (onPress && (
            <Icon name="chevron-forward" size={18} color={darkColors.textDisabled} />
          ))
        )}
      </View>
    </>
  );

  if (!onPress) return <View style={[styles.row, disabled && styles.disabled]}>{body}</View>;
  return (
    <Tap style={styles.row} onPress={onPress} disabled={disabled || loading} scaleTo={0.98}>
      {body}
    </Tap>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.group}>{children}</View>
    </View>
  );
}

// ── Settings Screen ──────────────────────────────────────────────────────────

export function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const {
    clearPin,
    isBiometricEnabled,
    setBiometricEnabled,
    isPinSet,
  } = useAuthStore();

  const [exporting, setExporting] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [bioAvailable, setBioAvailable] = useState(false);
  const [sensorType, setSensorType] = useState<string>('Fingerprint');

  // Custom Dark Popups state
  const [exportSuccessPath, setExportSuccessPath]         = useState<string | null>(null);
  const [restoreConfirmVisible, setRestoreConfirmVisible] = useState(false);
  const [restoreSuccessVisible, setRestoreSuccessVisible] = useState(false);
  const [resetPinConfirmVisible, setResetPinConfirmVisible] = useState(false);
  const [customAlert, setCustomAlert]                     = useState<{
    title: string;
    message: string;
    variant?: ModalVariant;
  } | null>(null);

  // Check biometrics sensor availability
  useEffect(() => {
    const instance = getBiometricsInstance();
    if (!instance) return;

    instance
      .isSensorAvailable()
      .then(({ available, biometryType }: { available: boolean; biometryType?: string }) => {
        setBioAvailable(available);
        if (biometryType === 'FaceID') setSensorType('Face ID');
        else if (biometryType === 'TouchID') setSensorType('Touch ID');
        else setSensorType('Fingerprint');
      })
      .catch(() => setBioAvailable(false));
  }, []);

  const lastBackup = storage.getString(StorageKeys.BACKUP_LAST_AT);
  const lastBackupLabel = lastBackup
    ? `Last backup: ${formatDate(new Date(lastBackup))} at ${formatTime(new Date(lastBackup))}`
    : 'You haven’t backed up yet';

  // ── Export ──────────────────────────────────────────────────────────────
  const handleExport = useCallback(async () => {
    setExporting(true);
    try {
      const zipPath = await exportBackup();
      setExportSuccessPath(zipPath);
    } catch (err: any) {
      setCustomAlert({
        title: 'Backup not saved',
        message: err?.message ?? 'Could not create backup file. Please check device permissions and storage.',
        variant: 'error',
      });
    } finally {
      setExporting(false);
    }
  }, []);

  // ── Restore ──────────────────────────────────────────────────────────────
  const restoreStartedRef = useRef(false);

  const runRestore = useCallback(async () => {
    if (restoreStartedRef.current) return;
    restoreStartedRef.current = true;

    setRestoring(true);
    try {
      const result = await restoreBackup();
      if (result === 'cancelled') return;
      if (result === 'restored') {
        setRestoreSuccessVisible(true);
        return;
      }
      setCustomAlert({
        title: 'Backup not restored',
        message: 'Could not restore from the selected backup file.',
        variant: 'error',
      });
    } catch (err: any) {
      setCustomAlert({
        title: 'Backup not restored',
        message: err?.message ?? 'Could not restore from the selected backup file.',
        variant: 'error',
      });
    } finally {
      setRestoring(false);
    }
  }, []);

  const handleConfirmRestore = useCallback(() => {
    restoreStartedRef.current = false;
    setRestoreConfirmVisible(false);

    setTimeout(() => {
      runRestore();
    }, 450);
  }, [runRestore]);

  // ── Toggle Biometrics ────────────────────────────────────────────────────
  const handleToggleBiometrics = useCallback(
    async (val: boolean) => {
      if (!isPinSet) {
        setCustomAlert({
          title: 'Set a PIN first',
          message: 'Fingerprint unlock needs a 4-digit PIN as a fallback.',
          variant: 'warning',
        });
        return;
      }

      if (!val) {
        haptic('selection');
        setBiometricEnabled(false);
        return;
      }

      // Test sensor prompt before enabling
      try {
        const instance = getBiometricsInstance();
        if (!instance) {
          setCustomAlert({
            title: 'Fingerprint not available',
            message: 'The sensor did not respond. Check that a fingerprint is set up on this phone.',
            variant: 'error',
          });
          return;
        }
        const { success } = await instance.simplePrompt({
          promptMessage: `Verify ${sensorType} to enable lock`,
          cancelButtonText: 'Cancel',
        });

        if (success) {
          setBiometricEnabled(true);
          setCustomAlert({
            title: `${sensorType} unlock is on`,
            message: 'You can still use your PIN at any time.',
            variant: 'success',
          });
        }
      } catch {
        // User cancelled prompt
      }
    },
    [isPinSet, sensorType, setBiometricEnabled],
  );

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{
        paddingTop: insets.top + spacing[5],
        paddingBottom: tabBarClearance(insets.bottom) + spacing[4],
      }}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.title}>Settings</Text>

      <Section title={t('backup.title')}>
        <SettingRow
          icon="cloud-upload-outline"
          tint="blue"
          title={t('backup.export')}
          subtitle={lastBackupLabel}
          onPress={handleExport}
          loading={exporting}
        />
        <SettingRow
          icon="cloud-download-outline"
          tint="blue"
          title={t('backup.import')}
          subtitle={t('backup.importHint')}
          onPress={() => setRestoreConfirmVisible(true)}
          loading={restoring}
          last
        />
      </Section>

      <Section title="Security">
        <SettingRow
          icon="finger-print"
          tint="green"
          title={`${sensorType} unlock`}
          subtitle={
            bioAvailable
              ? 'Open the app without typing your PIN'
              : `No ${sensorType.toLowerCase()} is set up on this phone`
          }
          disabled={!bioAvailable}
          right={
            <Switch
              accessibilityLabel={`${sensorType} unlock`}
              value={isBiometricEnabled}
              onValueChange={handleToggleBiometrics}
              disabled={!bioAvailable}
              trackColor={{ false: darkColors.border, true: darkColors.accent }}
              thumbColor={isBiometricEnabled ? darkColors.primary : darkColors.textSecondary}
            />
          }
        />
        <SettingRow
          icon="key-outline"
          tint="green"
          title="Reset PIN"
          subtitle="Remove your PIN and choose a new one"
          onPress={() => setResetPinConfirmVisible(true)}
          last
        />
      </Section>

      <Section title="About">
        <SettingRow
          icon="phone-portrait-outline"
          title="Stored on this phone"
          subtitle="Nothing is sent online. Export a backup to keep a second copy."
          last
        />
      </Section>

      <View style={styles.footer}>
        <Image source={require('../assets/logo.png')} style={styles.footerLogo} />
        <Text style={styles.footerBrand}>OfflineLedger 1.0.5</Text>
        <Text style={styles.footerText}>Engineered by CORE TECH AI Team</Text>
        <Text style={styles.footerText}>
          © {new Date().getFullYear()} CORE TECH. All rights reserved.
        </Text>
      </View>

      {/* ── Export Success Custom Popup ───────────────────────────────────── */}
      <CustomModal
        visible={!!exportSuccessPath}
        title="Backup saved"
        variant="success"
        singleButton
        message={
          exportSuccessPath
            ? `${
                exportSuccessPath.startsWith('content:')
                  ? 'It’s in the folder you chose.'
                  : `${exportSuccessPath.split('/').pop()}\n\nIt’s in your Downloads folder.`
              } Copy it somewhere safe, like a computer or another phone. Anyone who has the file can read your records.`
            : ''
        }
        confirmText="Done"
        onConfirm={() => setExportSuccessPath(null)}
      />

      {/* ── Restore Confirmation Custom Popup ─────────────────────────────── */}
      <CustomModal
        visible={restoreConfirmVisible}
        title="Replace everything with a backup?"
        variant="warning"
        message="All current clients, notes and balances will be replaced by the backup file. This can't be undone."
        confirmText="Choose file"
        cancelText="Cancel"
        onConfirm={handleConfirmRestore}
        onCancel={() => setRestoreConfirmVisible(false)}
      />

      {restoreSuccessVisible ? (
        <CustomModal
          visible
          title="Backup restored"
          variant="success"
          singleButton
          message="Your records, profile photos, and documents are ready. Restart the app to load them. If the app does not restart, close it from Recents and open it again."
          confirmText="Restart app"
          onConfirm={() => {
            try {
              restartApp();
            } catch (e: any) {
              setRestoreSuccessVisible(false);
              setCustomAlert({
                title: 'Restart the App',
                message:
                  e?.message ??
                  'Please close OfflineLedger from Recents, then open it again to load the restored data.',
                variant: 'info',
              });
            }
          }}
        />
      ) : null}

      {/* ── Reset PIN Confirmation Popup ─────────────────────────────────── */}
      <CustomModal
        visible={resetPinConfirmVisible}
        title="Reset your PIN?"
        icon="key-outline"
        variant="danger"
        message="Your PIN and fingerprint unlock will be removed, and you'll choose a new PIN right away. Your records stay as they are."
        confirmText="Reset PIN"
        cancelText="Cancel"
        onConfirm={() => {
          setResetPinConfirmVisible(false);
          clearPin(); // Opens the lock screen straight away, ready for a new PIN
        }}
        onCancel={() => setResetPinConfirmVisible(false)}
      />

      {/* ── Custom Alert Popup ───────────────────────────────────────────── */}
      <CustomModal
        visible={!!customAlert}
        title={customAlert?.title ?? ''}
        message={customAlert?.message ?? ''}
        variant={customAlert?.variant ?? 'info'}
        singleButton
        confirmText="OK"
        onConfirm={() => setCustomAlert(null)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: darkColors.background },
  title: {
    ...typography.displaySmall,
    color: darkColors.textPrimary,
    paddingHorizontal: spacing[5],
  },
  sectionTitle: {
    ...typography.labelLarge,
    color: darkColors.textSecondary,
    marginTop: spacing[6],
    marginBottom: spacing[2],
    marginHorizontal: spacing[5],
  },
  group: {
    marginHorizontal: spacing[4],
    borderRadius: radius.lg,
    backgroundColor: darkColors.surface,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[4],
    paddingLeft: spacing[4],
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.5 },
  rowBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    minHeight: 72,
    paddingVertical: spacing[3],
    paddingRight: spacing[4],
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: darkColors.border,
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: {
    ...typography.bodyLarge,
    fontWeight: fontWeight.medium,
    color: darkColors.textPrimary,
  },
  rowSubtitle: { ...typography.bodySmall, color: darkColors.textSecondary, lineHeight: 18 },
  footer: { alignItems: 'center', gap: spacing[1], marginTop: spacing[10] },
  footerLogo: { width: 48, height: 48, borderRadius: 24, marginBottom: spacing[2] },
  footerBrand: {
    ...typography.labelLarge,
    fontWeight: fontWeight.semibold,
    color: darkColors.textPrimary,
  },
  footerText: { ...typography.bodySmall, color: darkColors.textSecondary },
});
