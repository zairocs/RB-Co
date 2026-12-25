// OfflineLedger — Root Navigator with a floating tab bar
import React, { useEffect, useRef, useState } from 'react';
import {
  createBottomTabNavigator,
  BottomTabBarProps,
  BottomTabNavigationOptions,
} from '@react-navigation/bottom-tabs';
import { Animated, Keyboard, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { UserStackNavigator } from './UserStackNavigator';
import { SettingsScreen } from '../screens/SettingsScreen';
import { LockScreen } from '../screens/LockScreen';
import { Appear, Icon, Tap } from '../components/ui';
import { useAuthStore } from '../store/useAuthStore';
import { darkColors, palette } from '../theme/colors';
import { glide, motion, useReduceMotion } from '../theme/motion';
import { layout, shadow, spacing } from '../theme/spacing';
import { fontWeight, typography } from '../theme/typography';

export type RootTabParamList = {
  Workers: undefined;
  Settings: undefined;
};

const Tab = createBottomTabNavigator<RootTabParamList>();

const TAB_ITEMS: Record<string, { label: string; icon: string }> = {
  Workers: { label: 'Clients', icon: 'people' },
  Settings: { label: 'Settings', icon: 'settings' },
};

const TAB_WIDTH = 116;
const INSET = 4;

function FloatingTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const slide = useRef(new Animated.Value(state.index)).current;
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    glide(slide, state.index).start();
  }, [state.index, slide]);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () =>
      setKeyboardOpen(true),
    );
    const hide = Keyboard.addListener('keyboardDidHide', () =>
      setKeyboardOpen(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // Inside a client the bar would cover the buttons at the bottom of the screen
  const insideClient = (state.routes[state.index].state?.index ?? 0) > 0;
  const hidden = insideClient || keyboardOpen;
  const presence = useRef(new Animated.Value(hidden ? 0 : 1)).current;
  useEffect(() => {
    glide(
      presence,
      hidden ? 0 : 1,
      hidden ? motion.exit : motion.enter,
    ).start();
  }, [hidden, presence]);

  return (
    <Animated.View
      style={[
        styles.wrapper,
        {
          bottom: Math.max(insets.bottom, 12) + layout.tabBarGap,
          opacity: presence,
          transform: [
            {
              translateY: presence.interpolate({
                inputRange: [0, 1],
                outputRange: [40, 0],
              }),
            },
          ],
        },
      ]}
      pointerEvents={hidden ? 'none' : 'box-none'}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
    >
      <View style={styles.bar}>
        <Animated.View
          style={[
            styles.indicator,
            {
              transform: [
                {
                  translateX: slide.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, TAB_WIDTH],
                  }),
                },
              ],
            },
          ]}
        />
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const item = TAB_ITEMS[route.name];
          const color = focused
            ? palette.white
            : darkColors.textSecondary;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented)
              navigation.navigate(route.name);
          };

          return (
            <Tap
              key={route.key}
              onPress={onPress}
              feedback="selection"
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              style={styles.item}
            >
              <Icon
                name={focused ? item.icon : `${item.icon}-outline`}
                color={color}
              />
              <Text style={[styles.label, { color }]}>{item.label}</Text>
            </Tap>
          );
        })}
      </View>
    </Animated.View>
  );
}

// The old screen drifts out and the new one in, in the direction the pill is moving
const TAB_TRANSITION: BottomTabNavigationOptions = {
  animation: 'shift',
  transitionSpec: {
    animation: 'timing',
    config: { duration: motion.enter, easing: motion.easing },
  },
  sceneStyleInterpolator: ({ current }) => ({
    sceneStyle: {
      opacity: current.progress.interpolate({
        inputRange: [-1, 0, 1],
        outputRange: [0, 1, 0],
      }),
      transform: [
        {
          translateX: current.progress.interpolate({
            inputRange: [-1, 0, 1],
            outputRange: [-motion.shift, 0, motion.shift],
          }),
        },
      ],
    },
  }),
};

const NO_TRANSITION: BottomTabNavigationOptions = { animation: 'none' };

const renderTabBar = (props: BottomTabBarProps) => (
  <FloatingTabBar {...props} />
);

export function RootNavigator() {
  const { isLocked, isPinSet } = useAuthStore();
  const reduceMotion = useReduceMotion();

  // Auth guard: render lock screen if locked or PIN not yet set
  if (isLocked || !isPinSet) {
    return <LockScreen />;
  }

  return (
    <Appear scale={0.96} style={styles.app}>
      <Tab.Navigator
        tabBar={renderTabBar}
        screenOptions={{
          headerShown: false,
          ...(reduceMotion ? NO_TRANSITION : TAB_TRANSITION),
        }}
      >
        <Tab.Screen name="Workers" component={UserStackNavigator} />
        <Tab.Screen name="Settings" component={SettingsScreen} />
      </Tab.Navigator>
    </Appear>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1 },
  wrapper: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  bar: {
    flexDirection: 'row',
    height: layout.tabBarHeight,
    padding: INSET,
    borderRadius: layout.tabBarHeight / 2,
    backgroundColor: palette.gray850,
    borderWidth: 1,
    borderColor: darkColors.border,
    ...shadow.lg,
  },
  indicator: {
    position: 'absolute',
    top: INSET,
    bottom: INSET,
    left: INSET,
    width: TAB_WIDTH,
    borderRadius: layout.tabBarHeight / 2,
    backgroundColor: darkColors.accent,
  },
  item: {
    width: TAB_WIDTH,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[2],
  },
  label: { ...typography.labelMedium, fontWeight: fontWeight.semibold },
});
