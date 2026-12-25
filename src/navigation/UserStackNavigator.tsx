// OfflineLedger — User Stack Navigator
// Handles the navigation stack inside the Users tab
import React from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import {
  createStackNavigator,
  StackCardStyleInterpolator,
  StackNavigationOptions,
} from '@react-navigation/stack';
import { UserListScreen } from '../screens/UserListScreen';
import { AddEditUserScreen } from '../screens/AddEditUserScreen';
import { UserDetailScreen } from '../screens/UserDetailScreen';
import { IconButton } from '../components/ui';
import { darkColors } from '../theme/colors';
import { motion, useReduceMotion } from '../theme/motion';
import { fontWeight } from '../theme/typography';

export type UserStackParamList = {
  UserList: undefined;
  UserDetail: { userId: string };
  AddEditUser: { userId?: string }; // undefined = create new
};

const Stack = createStackNavigator<UserStackParamList>();

const renderBack = ({ onPress }: { onPress?: () => void }) =>
  onPress ? (
    <View style={styles.back}>
      <IconButton icon="arrow-back" label="Back" onPress={onPress} />
    </View>
  ) : null;

// The same drift and fade as the tabs: the new page comes in from the right as the old one
// leaves to the left, and the other way round when going back.
const pageStyle: StackCardStyleInterpolator = ({ current, next }) => {
  const progress = next ? Animated.add(current.progress, next.progress) : current.progress;
  const inputRange = [0, 1, 2];
  return {
    cardStyle: {
      opacity: progress.interpolate({ inputRange, outputRange: [0, 1, 0], extrapolate: 'clamp' }),
      transform: [
        {
          translateX: progress.interpolate({
            inputRange,
            outputRange: [motion.shift, 0, -motion.shift],
            extrapolate: 'clamp',
          }),
        },
      ],
    },
  };
};

const pageTiming = {
  animation: 'timing' as const,
  config: { duration: motion.enter, easing: motion.easing },
};
const PAGE_TRANSITION: StackNavigationOptions = {
  transitionSpec: { open: pageTiming, close: pageTiming },
  cardStyleInterpolator: pageStyle,
  cardOverlayEnabled: false,
  cardShadowEnabled: false,
};

export function UserStackNavigator() {
  const reduceMotion = useReduceMotion();
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: {
          backgroundColor: darkColors.background,
          elevation: 0,
          shadowOpacity: 0,
        },
        headerTintColor: darkColors.textPrimary,
        headerTitleAlign: 'left',
        headerLeft: renderBack,
        headerTitleStyle: {
          fontWeight: fontWeight.bold,
          fontSize: 18,
          color: darkColors.textPrimary,
        },
        cardStyle: { backgroundColor: darkColors.background },
        ...(reduceMotion ? { animation: 'none' as const } : PAGE_TRANSITION),
      }}
    >
      <Stack.Screen
        name="UserList"
        component={UserListScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="UserDetail"
        component={UserDetailScreen}
        options={{ title: '' }}
      />
      <Stack.Screen
        name="AddEditUser"
        component={AddEditUserScreen}
        options={{ title: '' }}
      />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  back: { marginLeft: 8 },
});
