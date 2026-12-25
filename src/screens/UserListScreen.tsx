// OfflineLedger — User List Screen: every client, searchable
import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  FlatList,
  Image,
  ListRenderItem,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { UserCard } from '../components/UserCard';
import { CustomModal } from '../components/CustomModal';
import { GenericNotesModal } from '../components/GenericNotesModal';
import {
  Appear,
  EmptyState,
  Fab,
  Icon,
  IconButton,
  Tap,
} from '../components/ui';
import { User } from '../db/models/User';
import { usersCollection } from '../db';
import { darkColors } from '../theme/colors';
import { typography, fontWeight } from '../theme/typography';
import { spacing, radius, tabBarClearance } from '../theme/spacing';
import { deletePrivateFile } from '../utils/fileStorage';
import { haptic } from '../utils/haptics';
import { UserStackParamList } from '../navigation/UserStackNavigator';

type NavProp = StackNavigationProp<UserStackParamList, 'UserList'>;

const FAB_SIZE = 60;
const NONE: ReadonlySet<string> = new Set();
const keyExtractor = (item: User) => item.id;

export function UserListScreen() {
  const navigation = useNavigation<NavProp>();
  const insets = useSafeAreaInsets();
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [notesModalOpen, setNotesModalOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState(NONE);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Watch the displayed columns too, so edits to a client show up in the list
  useEffect(() => {
    const subscription = usersCollection
      .query()
      .observeWithColumns([
        'name',
        'phone',
        'cnic',
        'avatar_path',
        'total_balance',
      ])
      .subscribe(users => {
        setAllUsers(users);
        setLoading(false);
      });
    return () => subscription.unsubscribe();
  }, []);

  // Client-side filter by name, phone or CNIC
  const search = query.trim().toLowerCase();
  const filteredUsers = useMemo(() => {
    if (!search) return allUsers;
    return allUsers.filter(
      u =>
        u.name?.toLowerCase().includes(search) ||
        u.phone?.toLowerCase().includes(search) ||
        u.cnic?.toLowerCase().includes(search),
    );
  }, [allUsers, search]);

  // ── Selection ───────────────────────────────────────────────────────────
  const selectedUsers = allUsers.filter(u => selectedIds.has(u.id));
  const selecting = selectedUsers.length > 0;
  const clearSelection = useCallback(() => setSelectedIds(NONE), []);

  const toggleSelected = useCallback((user: User) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (!next.delete(user.id)) next.add(user.id);
      return next;
    });
  }, []);

  const handleLongPress = useCallback(
    (user: User) => {
      haptic('press');
      toggleSelected(user);
    },
    [toggleSelected],
  );

  // Back leaves selection instead of the app
  useFocusEffect(
    useCallback(() => {
      if (!selecting) return;
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          clearSelection();
          return true;
        },
      );
      return () => subscription.remove();
    }, [selecting, clearSelection]),
  );
  // Leaving the screen ends the selection
  useFocusEffect(useCallback(() => clearSelection, [clearSelection]));

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      for (const user of selectedUsers) {
        const files = await user.deleteWithRelated();
        await Promise.all(files.map(deletePrivateFile));
      }
      haptic('success');
      clearSelection();
    } catch (err) {
      console.warn('[UserListScreen] Delete clients failed:', err);
      haptic('error');
      Alert.alert(
        'Not everything was deleted',
        'The clients still in the list were kept. Please try again.',
      );
    } finally {
      setConfirmDelete(false);
      setDeleting(false);
    }
  };

  const handleUserPress = useCallback(
    (user: User) => {
      if (selecting) toggleSelected(user);
      else navigation.navigate('UserDetail', { userId: user.id });
    },
    [navigation, selecting, toggleSelected],
  );

  const handleAddPress = useCallback(
    () => navigation.navigate('AddEditUser', {}),
    [navigation],
  );

  const renderItem: ListRenderItem<User> = useCallback(
    ({ item }) => (
      <UserCard
        user={item}
        onPress={handleUserPress}
        onLongPress={handleLongPress}
        selecting={selecting}
        selected={selectedIds.has(item.id)}
      />
    ),
    [handleUserPress, handleLongPress, selecting, selectedIds],
  );

  if (loading) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <ActivityIndicator size="large" color={darkColors.primary} />
      </View>
    );
  }

  const total = allUsers.length;
  const clientWord = total === 1 ? 'client' : 'clients';
  const countLabel = search
    ? `${filteredUsers.length} of ${total} ${clientWord}`
    : `${total} ${clientWord}`;
  const clearance = tabBarClearance(insets.bottom);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* The header sits outside the list, so typing never rebuilds the search box */}
      <View style={styles.header}>
        {selecting ? (
          <Appear
            key="selecting"
            y={-12}
            style={[styles.brandRow, styles.selectionRow]}
          >
            <IconButton
              icon="close"
              label="Cancel selection"
              onPress={clearSelection}
            />
            <Text style={styles.brand} accessibilityLiveRegion="polite">
              {selectedUsers.length} selected
            </Text>
            <IconButton
              icon="trash-outline"
              label="Delete selected clients"
              filled
              feedback={null}
              onPress={() => setConfirmDelete(true)}
            />
          </Appear>
        ) : (
          <Appear key="brand" y={-12} style={styles.brandRow}>
            <Image source={require('../assets/logo.png')} style={styles.logo} />
            <Text style={styles.brand}>RB Co.</Text>
            <Tap
              style={styles.notesButton}
              onPress={() => setNotesModalOpen(true)}
              accessibilityLabel="General notes"
            >
              <Icon
                name="create-outline"
                size={18}
                color={darkColors.accentText}
              />
              <Text style={styles.notesText}>Notes</Text>
            </Tap>
          </Appear>
        )}

        <View style={styles.titleRow}>
          <Text style={styles.title}>Clients</Text>
          {total > 0 && <Text style={styles.count}>{countLabel}</Text>}
        </View>

        <View style={styles.searchBar}>
          <Icon name="search" size={19} color={darkColors.textSecondary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search name, phone or CNIC"
            placeholderTextColor={darkColors.textSecondary}
            accessibilityLabel="Search clients"
            value={query}
            onChangeText={setQuery}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            cursorColor={darkColors.primary}
            selectionColor={darkColors.textSecondary}
          />
          {query.length > 0 && (
            <IconButton
              icon="close"
              label="Clear search"
              size={32}
              onPress={() => setQuery('')}
            />
          )}
        </View>
      </View>

      <FlatList
        data={filteredUsers}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ListEmptyComponent={
          search ? (
            <EmptyState
              icon="search"
              title="No matching clients"
              hint={`Nothing matches “${query.trim()}”. Check the spelling, or search by phone number.`}
            />
          ) : (
            <EmptyState
              icon="people-outline"
              title="Add your first client"
              hint="Keep their contact details, documents, notes and advances in one place."
            />
          )
        }
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: clearance + FAB_SIZE + spacing[4] },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        extraData={selectedIds}
        initialNumToRender={15}
        maxToRenderPerBatch={20}
        windowSize={10}
      />

      {!selecting && (
        <Fab label="Add client" onPress={handleAddPress} bottom={clearance} />
      )}

      <CustomModal
        visible={confirmDelete}
        title={
          selectedUsers.length === 1
            ? `Delete ${selectedUsers[0].name}?`
            : `Delete ${selectedUsers.length} clients?`
        }
        variant="danger"
        message={`${
          selectedUsers.length > 1
            ? `${selectedUsers.map(u => u.name).join(', ')}. `
            : ''
        }Their documents, notes, advances and balance will be deleted too. This can't be undone.`}
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete(false)}
      />

      <GenericNotesModal
        visible={notesModalOpen}
        onClose={() => setNotesModalOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: darkColors.background },
  centered: { alignItems: 'center', justifyContent: 'center' },
  header: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[3],
    paddingBottom: spacing[3],
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  // Same height as the brand row, so the list doesn't jump
  selectionRow: { height: 40, marginLeft: -spacing[2] },
  logo: { width: 36, height: 36, borderRadius: 18 },
  brand: {
    ...typography.bodyLarge,
    flex: 1,
    fontWeight: fontWeight.semibold,
    color: darkColors.textPrimary,
  },
  notesButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    minHeight: 40,
    paddingHorizontal: spacing[4],
    borderRadius: radius.full,
    backgroundColor: darkColors.surface,
  },
  notesText: {
    ...typography.labelMedium,
    fontWeight: fontWeight.semibold,
    color: darkColors.textPrimary,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: spacing[5],
    marginBottom: spacing[4],
  },
  title: { ...typography.displaySmall, color: darkColors.textPrimary },
  count: {
    ...typography.bodyMedium,
    color: darkColors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    height: 50,
    paddingLeft: spacing[4],
    paddingRight: spacing[2],
    borderRadius: radius.md,
    backgroundColor: darkColors.surface,
  },
  searchInput: {
    ...typography.bodyMedium,
    flex: 1,
    height: '100%',
    padding: 0,
    color: darkColors.textPrimary,
  },
  listContent: { flexGrow: 1 },
});
