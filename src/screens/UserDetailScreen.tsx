// OfflineLedger — User Detail Screen
// One client: Profile | Documents | Notes | Balance | Receipts
import React, {
  useState,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
} from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DocumentsScreen } from './DocumentsScreen';
import { NotepadScreen } from './NotepadScreen';
import { BalanceScreen } from './BalanceScreen';
import { ReceiptsScreen } from './ReceiptsScreen';
import { Avatar } from '../components/Avatar';
import { CustomModal } from '../components/CustomModal';
import {
  Appear,
  Button,
  EmptyState,
  Icon,
  IconButton,
  Panes,
  Tap,
} from '../components/ui';
import { User } from '../db/models/User';
import { darkColors } from '../theme/colors';
import { glide } from '../theme/motion';
import { typography } from '../theme/typography';
import { radius, spacing } from '../theme/spacing';
import { formatDate } from '../utils/formatters';
import { haptic } from '../utils/haptics';
import { UserStackParamList } from '../navigation/UserStackNavigator';
import { deletePrivateFile } from '../utils/fileStorage';
import { useImagePicker } from '../hooks/useImagePicker';
import { useClient } from '../hooks/useClient';

type NavProp = StackNavigationProp<UserStackParamList, 'UserDetail'>;
type RoutePr = RouteProp<UserStackParamList, 'UserDetail'>;

type TabId = 'profile' | 'documents' | 'notepad' | 'balance' | 'receipts';

const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: 'profile', label: 'Profile', icon: 'person' },
  { id: 'documents', label: 'Docs', icon: 'documents' },
  { id: 'notepad', label: 'Notes', icon: 'reader' },
  { id: 'balance', label: 'Balance', icon: 'wallet' },
  { id: 'receipts', label: 'Receipts', icon: 'receipt' },
];
const TAB_ORDER = TABS.map(tab => tab.id);

export function UserDetailScreen() {
  const navigation = useNavigation<NavProp>();
  const { userId } = useRoute<RoutePr>().params;
  const { user, loading } = useClient(userId);

  const [activeTab, setTab] = useState<TabId>('profile');
  const [confirmDeleteVisible, setConfirmDeleteVisible] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const { pickFromGallery } = useImagePicker({
    subDir: 'avatars',
    onSuccess: async savedPath => {
      if (!user) return;
      const previous = user.avatarPath;
      await user.updateDetails({ avatarPath: savedPath });
      if (previous) await deletePrivateFile(previous);
      haptic('success');
    },
    onError: msg => Alert.alert('Could not change the photo', msg),
  });

  const handleEdit = useCallback(() => {
    navigation.navigate('AddEditUser', { userId });
  }, [navigation, userId]);

  const hasUser = !!user;
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: hasUser
        ? () => (
            <View style={styles.headerActions}>
              <IconButton
                icon="pencil-outline"
                label="Edit client"
                onPress={handleEdit}
              />
              <IconButton
                icon="trash-outline"
                label="Delete client"
                feedback={null}
                onPress={() => setConfirmDeleteVisible(true)}
              />
            </View>
          )
        : undefined,
    });
  }, [navigation, hasUser, handleEdit]);

  const handleConfirmDelete = useCallback(async () => {
    if (!user) return;
    setIsDeleting(true);
    try {
      const files = await user.deleteWithRelated();
      await Promise.all(files.map(deletePrivateFile));
      setConfirmDeleteVisible(false);
      haptic('success');
      navigation.goBack();
    } catch (err) {
      console.warn('[UserDetailScreen] Delete client failed:', err);
      setConfirmDeleteVisible(false);
      haptic('error');
      Alert.alert(
        'Client not deleted',
        'Nothing was removed. Please try again.',
      );
    } finally {
      setIsDeleting(false);
    }
  }, [user, navigation]);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={darkColors.primary} size="large" />
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.centered}>
        <EmptyState
          icon="person-outline"
          title="Client not found"
          hint="This client may have been deleted. Go back to see your current list."
        />
      </View>
    );
  }

  const renderTab = (id: TabId) => {
    switch (id) {
      case 'profile':
        return <ProfileTab user={user} onEdit={handleEdit} />;
      case 'documents':
        return <DocumentsScreen userId={userId} />;
      case 'notepad':
        return <NotepadScreen userId={userId} />;
      case 'balance':
        return <BalanceScreen userId={userId} />;
      case 'receipts':
        return <ReceiptsScreen userId={userId} />;
    }
  };

  return (
    <Appear style={styles.screen}>
      <View style={styles.header}>
        <View>
          <Avatar name={user.name} avatarPath={user.avatarPath} size={72} />
          <View style={styles.photoBadge}>
            <IconButton
              icon="camera-outline"
              label="Change photo"
              size={30}
              color={darkColors.textOnPrimary}
              onPress={pickFromGallery}
            />
          </View>
        </View>
        <View style={styles.headerInfo}>
          <Text style={styles.name} numberOfLines={2}>
            {user.name}
          </Text>
          <Text style={styles.meta}>Added {formatDate(user.createdAt)}</Text>
        </View>
      </View>

      <TabBar active={activeTab} onChange={setTab} />

      <Panes order={TAB_ORDER} active={activeTab} render={renderTab} />

      <CustomModal
        visible={confirmDeleteVisible}
        title={`Delete ${user.name}?`}
        variant="danger"
        message="Their documents, notes, advances and balance will be deleted too. This can't be undone."
        confirmText="Delete"
        loading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteVisible(false)}
      />
    </Appear>
  );
}

// ── Tab bar with a sliding underline ────────────────────────────────────────

function TabBar({
  active,
  onChange,
}: {
  active: TabId;
  onChange: (id: TabId) => void;
}) {
  const { width } = useWindowDimensions();
  const tabWidth = (width - spacing[2] * 2) / TABS.length;
  const index = TABS.findIndex(tab => tab.id === active);
  const slide = useRef(new Animated.Value(index)).current;

  useEffect(() => {
    glide(slide, index).start();
  }, [index, slide]);

  return (
    <View style={styles.tabBar} accessibilityRole="tablist">
      {TABS.map(tab => {
        const selected = tab.id === active;
        const color = selected
          ? darkColors.accentText
          : darkColors.textSecondary;
        return (
          <Tap
            key={tab.id}
            style={styles.tabItem}
            feedback={selected ? null : 'selection'}
            onPress={() => onChange(tab.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={tab.label}
          >
            <Icon
              name={selected ? tab.icon : `${tab.icon}-outline`}
              size={21}
              color={color}
            />
            <Text
              style={[styles.tabLabel, { color }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
            >
              {tab.label}
            </Text>
          </Tap>
        );
      })}
      <Animated.View
        style={[
          styles.tabUnderline,
          {
            width: tabWidth - spacing[5],
            transform: [
              {
                translateX: slide.interpolate({
                  inputRange: [0, TABS.length - 1],
                  outputRange: [0, tabWidth * (TABS.length - 1)],
                }),
              },
            ],
          },
        ]}
      />
    </View>
  );
}

// ── Profile Tab ─────────────────────────────────────────────────────────────

function ProfileTab({ user, onEdit }: { user: User; onEdit: () => void }) {
  const insets = useSafeAreaInsets();
  const rows = [
    { label: 'Phone', value: user.phone, icon: 'call-outline' },
    { label: 'CNIC', value: user.cnic, icon: 'card-outline' },
    { label: 'Email', value: user.email, icon: 'mail-outline' },
    { label: 'Address', value: user.address, icon: 'location-outline' },
  ];
  const missing = rows.some(row => !row.value);

  return (
    <ScrollView
      contentContainerStyle={[
        styles.profile,
        { paddingBottom: Math.max(insets.bottom, 12) + spacing[5] },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {rows.map(row => (
        <View key={row.label} style={styles.profileRow}>
          <View style={styles.profileIcon}>
            <Icon name={row.icon} size={19} color={darkColors.accentText} />
          </View>
          <View style={styles.profileBody}>
            <Text style={styles.profileLabel}>{row.label}</Text>
            <Text
              style={[styles.profileValue, !row.value && styles.profileEmpty]}
              selectable
            >
              {row.value || 'Not added'}
            </Text>
          </View>
        </View>
      ))}
      <Button
        label={missing ? 'Add missing details' : 'Edit details'}
        variant="secondary"
        onPress={onEdit}
        style={styles.editButton}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: darkColors.background },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: darkColors.background,
  },

  headerActions: {
    flexDirection: 'row',
    gap: spacing[1],
    marginRight: spacing[3],
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[5],
    paddingHorizontal: spacing[5],
    paddingTop: spacing[1],
    paddingBottom: spacing[5],
  },
  photoBadge: {
    position: 'absolute',
    right: -8,
    bottom: -6,
    borderRadius: 18,
    borderWidth: 3,
    borderColor: darkColors.background,
    backgroundColor: darkColors.primary,
  },
  headerInfo: { flex: 1, gap: spacing[1] },
  name: { ...typography.h1, color: darkColors.textPrimary },
  meta: { ...typography.bodySmall, color: darkColors.textSecondary },

  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: darkColors.border,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[1],
    paddingTop: spacing[2],
    paddingBottom: spacing[3],
  },
  tabLabel: { ...typography.labelSmall, fontSize: 12, letterSpacing: 0 },
  tabUnderline: {
    position: 'absolute',
    bottom: -1,
    left: spacing[2] + spacing[5] / 2,
    height: 3,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    backgroundColor: darkColors.accentText,
  },
  profile: { paddingHorizontal: spacing[5], paddingTop: spacing[2] },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[4] },
  profileIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: darkColors.accentTint,
  },
  profileBody: {
    flex: 1,
    gap: 2,
    paddingVertical: spacing[4],
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: darkColors.border,
  },
  profileLabel: { ...typography.bodySmall, color: darkColors.textSecondary },
  profileValue: { ...typography.bodyLarge, color: darkColors.textPrimary },
  profileEmpty: { color: darkColors.textDisabled },
  editButton: { marginTop: spacing[6] },
});
