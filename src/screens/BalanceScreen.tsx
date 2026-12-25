// OfflineLedger — Balance / Ledger Screen
// Per-client ledger: what is left to pay, and every advance taken from it.
import React, {
  useEffect,
  useState,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import {
  FlatList,
  ListRenderItem,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Q } from '@nozbe/watermelondb';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BalanceCard } from '../components/BalanceCard';
import { AdvanceRow } from '../components/AdvanceRow';
import { CustomModal } from '../components/CustomModal';
import {
  Appear,
  Button,
  EmptyState,
  Fab,
  Field,
  Sheet,
} from '../components/ui';
import { AdvanceEntry } from '../db/models/AdvanceEntry';
import { database, advancesCollection } from '../db';
import { useClient } from '../hooks/useClient';
import { darkColors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing } from '../theme/spacing';
import { INPUT_LIMITS, formatCurrency, parseAmount } from '../utils/formatters';
import { haptic } from '../utils/haptics';
import { overLimitAmounts } from '../utils/overLimit';

interface BalanceScreenProps {
  userId: string;
}

const SAVE_FAILED = 'Could not save. Please try again.';

// ── Add advance ─────────────────────────────────────────────────────────────

interface AddAdvanceSheetProps {
  visible: boolean;
  onSave: (amount: number, description: string) => Promise<void>;
  onClose: () => void;
}

function AddAdvanceSheet({ visible, onSave, onClose }: AddAdvanceSheetProps) {
  const [amount, setAmount] = useState('');
  const [desc, setDesc] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const amountRef = useRef<TextInput>(null);

  // Start clean each time it opens
  useEffect(() => {
    if (!visible) return;
    setAmount('');
    setDesc('');
    setError('');
  }, [visible]);

  const handleSave = async () => {
    if (saving) return;
    const parsed = parseAmount(amount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError('Enter an amount greater than 0');
      haptic('error');
      return;
    }
    setSaving(true);
    try {
      await onSave(parsed, desc.trim());
      haptic('success');
      onClose();
    } catch (err) {
      console.warn('[BalanceScreen] Add advance error:', err);
      setError(SAVE_FAILED);
      haptic('error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      initialFocus={amountRef}
      title="Record an advance"
    >
      <Field
        label="Amount"
        ref={amountRef}
        amount
        onChangeText={text => {
          setAmount(text);
          setError('');
        }}
        error={error}
        placeholder="0"
      />
      <Field
        label="What it was for (optional)"
        maxLength={INPUT_LIMITS.description}
        onChangeText={setDesc}
        placeholder="Eid advance"
        autoCapitalize="sentences"
        returnKeyType="done"
        onSubmitEditing={handleSave}
      />
      <Button
        label="Record advance"
        onPress={handleSave}
        loading={saving}
        feedback={null}
      />
    </Sheet>
  );
}

// ── Edit total balance ──────────────────────────────────────────────────────

interface EditBalanceSheetProps {
  visible: boolean;
  current: number;
  onSave: (newTotal: number) => Promise<void>;
  onClose: () => void;
}

function EditBalanceSheet({
  visible,
  current,
  onSave,
  onClose,
}: EditBalanceSheetProps) {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const amountRef = useRef<TextInput>(null);

  // Pre-fill with current value when it opens
  useEffect(() => {
    if (!visible) return;
    setValue(current > 0 ? String(current) : '');
    setError('');
  }, [visible, current]);

  const handleSave = async () => {
    if (saving) return;
    const parsed = parseAmount(value);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setError('Enter the amount in digits, like 25000');
      haptic('error');
      return;
    }
    setSaving(true);
    try {
      await onSave(parsed);
      haptic('success');
      onClose();
    } catch (err) {
      console.warn('[BalanceScreen] Save total error:', err);
      setError(SAVE_FAILED);
      haptic('error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      initialFocus={amountRef}
      title="Total balance"
      subtitle="The full salary or amount agreed with this client."
    >
      <Field
        label="Amount"
        ref={amountRef}
        amount
        defaultValue={current > 0 ? String(current) : ''}
        onChangeText={text => {
          setValue(text);
          setError('');
        }}
        error={error}
        placeholder="0"
        returnKeyType="done"
        onSubmitEditing={handleSave}
      />
      <Button
        label="Save total"
        onPress={handleSave}
        loading={saving}
        feedback={null}
      />
    </Sheet>
  );
}

// ── Balance Screen ──────────────────────────────────────────────────────────

const keyExtractor = (item: AdvanceEntry) => item.id;

export function BalanceScreen({ userId }: BalanceScreenProps) {
  const insets = useSafeAreaInsets();
  const { user } = useClient(userId);
  const [advances, setAdvances] = useState<AdvanceEntry[]>([]);
  // Nothing is drawn until the records are in, so a wrong figure never flashes up
  const [loaded, setLoaded] = useState(false);
  const [addVisible, setAddVisible] = useState(false);
  const [editVisible, setEditVisible] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdvanceEntry | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const subscription = advancesCollection
      .query(Q.where('user_id', userId), Q.sortBy('created_at', Q.desc))
      .observe()
      .subscribe(rows => {
        setAdvances(rows);
        setLoaded(true);
      });
    return () => subscription.unsubscribe();
  }, [userId]);

  const totalAdvances = useMemo(
    () => advances.reduce((sum, e) => sum + (e.amount ?? 0), 0),
    [advances],
  );

  const overBy = useMemo(
    () => overLimitAmounts(advances, user?.totalBalance ?? 0),
    [advances, user?.totalBalance],
  );

  const handleAddAdvance = async (amount: number, description: string) => {
    await database.write(async () => {
      await advancesCollection.create(record => {
        record.userId = userId;
        record.amount = amount;
        record.description = description;
      });
    });
  };

  const handleSaveTotal = async (newTotal: number) => {
    await user?.updateDetails({ totalBalance: newTotal });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await database.write(() => deleteTarget.destroyPermanently());
      haptic('success');
      setDeleteTarget(null);
    } catch (err) {
      console.warn('[BalanceScreen] Delete advance error:', err);
      haptic('error');
    } finally {
      setDeleting(false);
    }
  };

  const renderItem: ListRenderItem<AdvanceEntry> = useCallback(
    ({ item }) => (
      <AdvanceRow
        entry={item}
        overBy={overBy.get(item.id)}
        onDelete={setDeleteTarget}
      />
    ),
    [overBy],
  );

  const fabBottom = Math.max(insets.bottom, 12) + spacing[3];

  return (
    <View style={styles.screen}>
      {loaded && user && (
        <Appear style={styles.screen}>
          <FlatList
            data={advances}
            keyExtractor={keyExtractor}
            renderItem={renderItem}
            ListHeaderComponent={
              <>
                {user && (
                  <BalanceCard
                    totalBalance={user.totalBalance ?? 0}
                    totalAdvances={totalAdvances}
                    onEditTotal={() => setEditVisible(true)}
                  />
                )}
                {advances.length > 0 && (
                  <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Advances</Text>
                    <Text style={styles.sectionCount}>
                      {advances.length}{' '}
                      {advances.length === 1 ? 'entry' : 'entries'}
                    </Text>
                  </View>
                )}
              </>
            }
            ListEmptyComponent={
              <EmptyState
                icon="cash-outline"
                title="No advances yet"
                hint="Record an advance and it comes off the remaining amount."
              />
            }
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: fabBottom + 76 },
            ]}
            showsVerticalScrollIndicator={false}
            initialNumToRender={20}
          />
        </Appear>
      )}

      <Fab
        label="Record an advance"
        onPress={() => setAddVisible(true)}
        bottom={fabBottom}
      />

      <AddAdvanceSheet
        visible={addVisible}
        onSave={handleAddAdvance}
        onClose={() => setAddVisible(false)}
      />

      {user && (
        <EditBalanceSheet
          visible={editVisible}
          current={user.totalBalance ?? 0}
          onSave={handleSaveTotal}
          onClose={() => setEditVisible(false)}
        />
      )}

      <CustomModal
        visible={!!deleteTarget}
        title="Delete this advance?"
        variant="danger"
        message={
          deleteTarget
            ? `PKR ${formatCurrency(
                deleteTarget.amount,
              )} goes back to the remaining amount. This can't be undone.`
            : ''
        }
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: darkColors.background },
  listContent: { flexGrow: 1 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: spacing[5],
    marginTop: spacing[6],
    marginBottom: spacing[3],
  },
  sectionTitle: { ...typography.h3, color: darkColors.textPrimary },
  sectionCount: { ...typography.bodySmall, color: darkColors.textSecondary },
});
