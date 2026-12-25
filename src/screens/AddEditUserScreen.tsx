// OfflineLedger — Add / Edit User Screen
import React, { useState, useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import {
  Alert,
  LayoutChangeEvent,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar } from '../components/Avatar';
import { BottomSheet } from '../components/BottomSheet';
import { Button, Field, Tap } from '../components/ui';
import { useKeyboardOverlap } from '../hooks/useKeyboardOverlap';
import { useImagePicker } from '../hooks/useImagePicker';
import { database, usersCollection } from '../db';
import { User } from '../db/models/User';
import { darkColors } from '../theme/colors';
import { typography, fontWeight } from '../theme/typography';
import { spacing } from '../theme/spacing';
import { UserStackParamList } from '../navigation/UserStackNavigator';
import {
  formatPhoneInput,
  formatCnicInput,
  isValidPhone,
  isValidCnic,
  INPUT_LIMITS,
  parseAmount,
} from '../utils/formatters';
import { haptic } from '../utils/haptics';

type RouteProps = RouteProp<UserStackParamList, 'AddEditUser'>;

interface FormState {
  name: string;
  phone: string;
  email: string;
  address: string;
  cnic: string;
  avatarPath: string;
  totalBalance: string;
}

const EMPTY_FORM: FormState = {
  name: '',
  phone: '',
  email: '',
  address: '',
  cnic: '',
  avatarPath: '',
  totalBalance: '',
};

type FieldKey = Exclude<keyof FormState, 'avatarPath'>;
type Errors = Partial<Record<FieldKey, string>>;

const FIELD_ORDER: FieldKey[] = ['name', 'phone', 'totalBalance', 'cnic', 'email', 'address'];

function validate(form: FormState): Errors {
  const errors: Errors = {};
  if (!form.name.trim()) errors.name = 'Enter the client’s name';
  if (!form.phone.trim()) errors.phone = 'Enter a phone number';
  else if (!isValidPhone(form.phone)) errors.phone = 'Use 11 digits, like 0300-1234567';
  if (!isValidCnic(form.cnic)) errors.cnic = 'A CNIC has 13 digits, like 42201-1234567-1';
  if (form.totalBalance.trim() && !Number.isFinite(parseAmount(form.totalBalance))) {
    errors.totalBalance = 'Enter the amount in digits, like 25000';
  }
  return errors;
}

export function AddEditUserScreen() {
  const navigation = useNavigation();
  const route = useRoute<RouteProps>();
  const insets = useSafeAreaInsets();
  const userId = route.params?.userId;
  const isEdit = Boolean(userId);

  const scrollRef = useRef<ScrollView>(null);
  const fieldY = useRef<Partial<Record<FieldKey, number>>>({});
  const screenRef = useRef<View>(null);
  const keyboard = useKeyboardOverlap(screenRef);

  const [existingUser, setExistingUser] = useState<User | null>(null);
  const [initial, setInitial] = useState<FormState>(EMPTY_FORM); // What the inputs start with
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [photoSheetOpen, setPhotoSheetOpen] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({ title: isEdit ? 'Edit client' : 'New client' });
  }, [navigation, isEdit]);

  // Load existing user data if editing
  useEffect(() => {
    if (!userId) return;
    let active = true;
    usersCollection
      .find(userId)
      .then(user => {
        if (!active) return;
        setExistingUser(user);
        const loaded: FormState = {
          name: user.name ?? '',
          phone: user.phone ?? '',
          email: user.email ?? '',
          address: user.address ?? '',
          cnic: user.cnic ?? '',
          avatarPath: user.avatarPath ?? '',
          totalBalance: String(user.totalBalance ?? 0),
        };
        setInitial(loaded);
        setForm(loaded);
      })
      .catch(err => console.warn('[AddEditUserScreen] Load client failed:', err));
    return () => {
      active = false;
    };
  }, [userId]);

  const { pickFromCamera, pickFromGallery } = useImagePicker({
    subDir: 'avatars',
    onSuccess: path => setForm(prev => ({ ...prev, avatarPath: path })),
    onError: msg => Alert.alert('Could not add the photo', msg),
  });

  const scrollToField = useCallback((key: FieldKey) => {
    // Wait for the keyboard to finish opening
    setTimeout(() => {
      const y = fieldY.current[key] ?? 0;
      scrollRef.current?.scrollTo({ y: Math.max(0, y - spacing[10]), animated: true });
    }, 150);
  }, []);

  const handleSave = useCallback(async () => {
    const found = validate(form);
    setErrors(found);
    const firstError = FIELD_ORDER.find(key => found[key]);
    if (firstError) {
      haptic('error');
      scrollToField(firstError);
      return;
    }

    setSaving(true);
    try {
      const details = {
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        address: form.address.trim(),
        cnic: form.cnic.trim(),
        avatarPath: form.avatarPath,
        totalBalance: parseAmount(form.totalBalance) || 0,
      };

      if (isEdit) {
        if (!existingUser) throw new Error('This client could not be loaded.');
        await existingUser.updateDetails(details);
      } else {
        await database.write(async () => {
          await usersCollection.create(record => {
            Object.assign(record, details);
          });
        });
      }

      haptic('success');
      navigation.goBack();
    } catch (err: any) {
      haptic('error');
      Alert.alert('Client not saved', err?.message ?? 'Please try again.');
    } finally {
      setSaving(false);
    }
  }, [form, isEdit, existingUser, navigation, scrollToField]);

  // Everything a field needs to join the form
  const bind = (key: FieldKey, format?: (value: string) => string) => ({
    // Only reformatted fields are written back while typing; see Field
    ...(format ? { value: form[key] } : { defaultValue: initial[key] }),
    error: errors[key],
    onChangeText: (value: string) => {
      setForm(prev => ({ ...prev, [key]: format ? format(value) : value }));
      setErrors(prev => (prev[key] ? { ...prev, [key]: undefined } : prev));
    },
    onFocus: () => scrollToField(key),
  });

  const track = (key: FieldKey) => (e: LayoutChangeEvent) => {
    fieldY.current[key] = e.nativeEvent.layout.y;
  };

  return (
    <View ref={screenRef} style={[styles.screen, { paddingBottom: keyboard }]}>
      <ScrollView
        key={existingUser?.id ?? 'new'} // Remount once the client has loaded
        ref={scrollRef}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 12) + spacing[5] },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.photo}>
          <Avatar
            name={form.name || '?'}
            avatarPath={form.avatarPath}
            size={96}
            onPress={() => setPhotoSheetOpen(true)}
          />
          <Tap onPress={() => setPhotoSheetOpen(true)} style={styles.photoButton}>
            <Text style={styles.photoText}>
              {form.avatarPath ? 'Change photo' : 'Add photo'}
            </Text>
          </Tap>
        </View>

        <View onLayout={track('name')}>
          <Field
            label="Full name"
            placeholder="Ali Hassan"
            autoCapitalize="words"
            maxLength={INPUT_LIMITS.name}
            {...bind('name')}
          />
        </View>
        <View onLayout={track('phone')}>
          <Field
            label="Phone number"
            placeholder="0300-1234567"
            keyboardType="number-pad"
            maxLength={INPUT_LIMITS.phone}
            {...bind('phone', formatPhoneInput)}
          />
        </View>
        <View onLayout={track('totalBalance')}>
          <Field
            label="Total balance"
            hint="The full salary or amount agreed with this client"
            placeholder="0"
            amount
            {...bind('totalBalance')}
          />
        </View>

        <Text style={styles.section}>Optional details</Text>

        <View onLayout={track('cnic')}>
          <Field
            label="CNIC"
            placeholder="42201-1234567-1"
            keyboardType="number-pad"
            maxLength={INPUT_LIMITS.cnic}
            {...bind('cnic', formatCnicInput)}
          />
        </View>
        <View onLayout={track('email')}>
          <Field
            label="Email"
            placeholder="ali@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            maxLength={INPUT_LIMITS.email}
            {...bind('email')}
          />
        </View>
        <View onLayout={track('address')}>
          <Field
            label="Address"
            placeholder="House 5, Block B, Karachi"
            multiline
            maxLength={INPUT_LIMITS.address}
            {...bind('address')}
          />
        </View>

        <Button
          label={isEdit ? 'Save changes' : 'Add client'}
          onPress={handleSave}
          loading={saving}
          disabled={isEdit && !existingUser}
          feedback={null}
          style={styles.save}
        />
      </ScrollView>

      <BottomSheet
        visible={photoSheetOpen}
        onClose={() => setPhotoSheetOpen(false)}
        title="Client photo"
        actions={[
          { label: 'Take a photo', icon: 'camera-outline', onPress: pickFromCamera },
          { label: 'Choose from gallery', icon: 'images-outline', onPress: pickFromGallery },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: darkColors.background },
  content: { paddingHorizontal: spacing[5], paddingTop: spacing[2], gap: spacing[5] },
  photo: { alignItems: 'center', gap: spacing[1] },
  photoButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing[4],
  },
  photoText: {
    ...typography.labelLarge,
    fontWeight: fontWeight.semibold,
    color: darkColors.textPrimary,
  },
  section: {
    ...typography.h3,
    color: darkColors.textPrimary,
    marginTop: spacing[4],
  },
  save: { marginTop: spacing[3] },
});
