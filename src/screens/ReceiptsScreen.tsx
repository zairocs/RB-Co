// RB Co. — Receipts Screen
// Read-only record of payments: tap one to view or share its receipt.
// Payments themselves are recorded and deleted in the Balance tab.
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { Q } from '@nozbe/watermelondb';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { advancesCollection } from '../db';
import { AdvanceEntry } from '../db/models/AdvanceEntry';
import {
  Appear,
  Button,
  EmptyState,
  Icon,
  SearchBar,
  Sheet,
  Tap,
} from '../components/ui';
import { Receipt, ReceiptPaper } from '../components/ReceiptPaper';
import { useClient } from '../hooks/useClient';
import { darkColors } from '../theme/colors';
import { typography, fontWeight } from '../theme/typography';
import { radius, spacing } from '../theme/spacing';
import {
  formatDate,
  formatCurrency,
  matchesReceipt,
  receiptNumber,
} from '../utils/formatters';
import { haptic } from '../utils/haptics';
import { overLimitAmounts } from '../utils/overLimit';
import { shareReceiptImage } from '../utils/shareReceipt';

interface ReceiptsScreenProps {
  userId: string;
}

const keyExtractor = (item: AdvanceEntry) => item.id;

export function ReceiptsScreen({ userId }: ReceiptsScreenProps) {
  const insets = useSafeAreaInsets();
  const { user } = useClient(userId);
  const [advances, setAdvances] = useState<AdvanceEntry[]>([]);
  // Nothing is drawn until the records are in, so a wrong figure never flashes up
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState('');
  // Kept while the sheet fades out, so it never flashes empty
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [sharing, setSharing] = useState(false);
  const paperRef = useRef<View>(null);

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

  const overBy = useMemo(
    () => overLimitAmounts(advances, user?.totalBalance ?? 0),
    [advances, user?.totalBalance],
  );

  const shown = useMemo(
    () => advances.filter(a => matchesReceipt(query, receiptNumber(a.createdAt))),
    [advances, query],
  );

  const openReceipt = (entry: AdvanceEntry) => {
    setReceipt({
      date: entry.createdAt,
      amount: entry.amount,
      receiptNumber: receiptNumber(entry.createdAt),
      clientName: user?.name || 'Client',
      clientPhone: user?.phone || '',
    });
    setReceiptOpen(true);
  };

  const handleShare = async () => {
    if (!receipt) return;
    setSharing(true);
    try {
      await shareReceiptImage(paperRef, receipt.receiptNumber);
    } catch (err: any) {
      haptic('error');
      Alert.alert('Receipt not shared', err?.message ?? 'Please try again.');
    } finally {
      setSharing(false);
    }
  };

  return (
    <View style={styles.screen}>
      {loaded && user && (
        <Appear style={styles.screen}>
          {advances.length > 0 && (
            <SearchBar
              label="Search receipts by ID"
              placeholder="Search by receipt ID"
              value={query}
              onChangeText={setQuery}
              style={styles.search}
            />
          )}
          <FlatList
            data={shown}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            keyExtractor={keyExtractor}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: insets.bottom + spacing[6] },
            ]}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              advances.length > 0 ? (
                <EmptyState
                  icon="search"
                  title="No matching receipts"
                  hint="Check the ID. It's the number after REC- on the receipt."
                />
              ) : (
                <EmptyState
                  icon="receipt-outline"
                  title="No receipts yet"
                  hint="Payments you record in the Balance tab show up here, ready to view or share."
                />
              )
            }
            extraData={overBy}
            renderItem={({ item }) => (
              <Tap
                style={styles.row}
                scaleTo={0.98}
                feedback="selection"
                onPress={() => openReceipt(item)}
              >
                <View style={styles.tile}>
                  <Icon
                    name="receipt-outline"
                    size={19}
                    color={darkColors.accentText}
                  />
                </View>
                <View style={styles.rowMain}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {item.description || 'Advance payment'}
                  </Text>
                  <Text style={styles.rowMeta}>
                    {receiptNumber(item.createdAt)},{' '}
                    {formatDate(item.createdAt)}
                  </Text>
                </View>
                <View style={styles.rowEnd}>
                  <Text style={styles.rowAmount} numberOfLines={1}>
                    {formatCurrency(item.amount)}
                  </Text>
                  <PaymentBadge over={overBy.has(item.id)} />
                </View>
              </Tap>
            )}
          />
        </Appear>
      )}

      {/* ── View / share a receipt ─────────────────────────────────────── */}
      <Sheet
        visible={receiptOpen}
        onClose={() => setReceiptOpen(false)}
        title="Receipt"
      >
        {receipt && <ReceiptPaper ref={paperRef} receipt={receipt} />}
        <Button
          label="Share receipt"
          icon="share-social-outline"
          onPress={handleShare}
          loading={sharing}
        />
      </Sheet>
    </View>
  );
}

function PaymentBadge({ over }: { over: boolean }) {
  const color = over ? darkColors.over : darkColors.paid;
  return (
    <View style={[styles.badge, over && styles.badgeOver]}>
      <Icon name={over ? 'trending-up' : 'checkmark'} size={13} color={color} />
      <Text style={[styles.badgeText, { color }]}>
        {over ? 'Over total' : 'Paid'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: darkColors.background },
  search: { marginHorizontal: spacing[4], marginTop: spacing[4] },
  listContent: { flexGrow: 1, paddingTop: spacing[4] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    marginHorizontal: spacing[4],
    marginBottom: spacing[2],
    padding: spacing[3],
    borderRadius: radius.md + 2,
    backgroundColor: darkColors.surface,
  },
  tile: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: darkColors.accentTint,
  },
  rowMain: { flex: 1, gap: 2 },
  rowTitle: { ...typography.bodyMedium, color: darkColors.textPrimary },
  rowMeta: { ...typography.bodySmall, color: darkColors.textSecondary },
  rowEnd: { alignItems: 'flex-end', gap: spacing[1] },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingLeft: 6,
    paddingRight: spacing[2],
    paddingVertical: 2,
    borderRadius: radius.sm,
    backgroundColor: darkColors.paidTint,
  },
  badgeOver: { backgroundColor: darkColors.overTint },
  badgeText: { ...typography.labelMedium, fontWeight: fontWeight.semibold },
  rowAmount: {
    ...typography.bodyLarge,
    fontWeight: fontWeight.semibold,
    fontVariant: ['tabular-nums'],
    color: darkColors.textPrimary,
  },
});
