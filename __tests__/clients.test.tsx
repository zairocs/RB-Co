import React from 'react';
import ReactTestRenderer, { act, ReactTestInstance } from 'react-test-renderer';
import { NativeModules, Text, TextInput } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { UserListScreen } from '../src/screens/UserListScreen';
import { BalanceScreen } from '../src/screens/BalanceScreen';
import { ReceiptsScreen } from '../src/screens/ReceiptsScreen';
import { createStackNavigator } from '@react-navigation/stack';
import { advancesCollection, database, usersCollection } from '../jest/testDatabase';

jest.mock('../src/db', () => require('../jest/testDatabase'));

let tree: ReactTestRenderer.ReactTestRenderer;
const settle = () => act(async () => { await new Promise<void>(r => setTimeout(() => r(), 340)); });
const render = async (node: React.ReactElement) => {
  await act(async () => {
    tree = ReactTestRenderer.create(<SafeAreaProvider>{node}</SafeAreaProvider>);
  });
  await settle();
};
const texts = () =>
  tree.root.findAllByType(Text).map(n => [n.props.children].flat(Infinity).join(''));

/** Finds the pressable around a text, or with an accessibility label, and fires it */
const fire = async (target: string, event: 'onPress' | 'onLongPress' = 'onPress') => {
  let node: ReactTestInstance | null =
    tree.root.findAll(n => n.props.accessibilityLabel === target && n.props[event])[0] ??
    tree.root
      .findAllByType(Text)
      .filter(n => [n.props.children].flat(Infinity).join('') === target)
      .pop() ??
    null;
  while (node && !node.props[event]) node = node.parent;
  if (!node) throw new Error(`Nothing to press for "${target}"`);
  await act(async () => node!.props[event]({}));
  await settle();
};
const addClient = (name: string) =>
  database.write(() =>
    usersCollection.create(u => {
      u.name = name;
      u.phone = '0300-1234567';
      u.totalBalance = 25000;
    }),
  );

afterEach(async () => {
  await act(async () => tree.unmount());
  await database.write(() => database.unsafeResetDatabase());
});

test('long press selects clients, and delete removes only those', async () => {
  for (const name of ['Ali', 'Bilal', 'Chand']) await addClient(name);
  const Stack = createStackNavigator();
  await render(
    <NavigationContainer>
      <Stack.Navigator>
        <Stack.Screen name="UserList" component={UserListScreen} />
      </Stack.Navigator>
    </NavigationContainer>,
  );

  await fire('Ali', 'onLongPress');
  expect(texts()).toContain('1 selected');
  await fire('Bilal');
  expect(texts()).toContain('2 selected');
  await fire('Bilal'); // tap again to unselect
  await fire('Chand');

  await fire('Delete selected clients');
  expect(texts()).toContain('Delete 2 clients?');
  expect(await usersCollection.query().fetchCount()).toBe(3);

  await fire('Delete');
  expect((await usersCollection.query().fetch()).map(u => u.name)).toEqual(['Bilal']);
  expect(texts()).not.toContain('2 selected');
});

test('a payment recorded in Balance shows up in Receipts, to view and share only', async () => {
  const user = await addClient('Ali');
  await render(<BalanceScreen userId={user.id} />);

  await fire('Record an advance');
  const [amount, note] = tree.root.findAllByType(TextInput);
  await act(async () => {
    amount.props.onChangeText('5,000');
    note.props.onChangeText('Cash');
  });
  await fire('Record advance');

  const [saved] = await advancesCollection.query().fetch();
  expect(saved).toMatchObject({ amount: 5000, description: 'Cash', userId: user.id });
  await act(async () => tree.unmount());

  await render(<ReceiptsScreen userId={user.id} />);
  expect(tree.root.findAll(n => /^(add|record|new)/i.test(n.props.accessibilityLabel ?? ''))).toEqual([]);
  await fire('Cash');
  expect(texts()).toEqual(expect.arrayContaining(['Five thousand rupees only', 'Paid', 'Share receipt']));

  // The client sees this payment only: no total, remaining or over-the-limit figures
  const receipt = tree.root.findAll(n => n.props.testID === 'receipt-paper')[0];
  const printed = receipt.findAllByType(Text).map(n => [n.props.children].flat(Infinity).join('')).join('|');
  expect(printed).toContain('5,000');
  expect(printed).toContain('Paid by|Ali');
  expect(printed).not.toMatch(/total|remaining|over|so far|25,000|20,000|cash|advance/i);

  // Shares the drawn receipt, not text
  const shareView = jest.fn(async () => true);
  NativeModules.ReceiptShareModule = { shareView };
  // The test renderer draws nothing, so views have no native handle of their own
  const renderer = require('react-native/Libraries/ReactNative/RendererProxy');
  jest.spyOn(renderer, 'findNodeHandle').mockReturnValue(7);
  await fire('Share receipt');
  expect(shareView).toHaveBeenCalledWith(
    7,
    expect.stringMatching(/^RB-Co-REC-\d{6}$/),
    expect.stringContaining('RB Co. receipt'),
  );
  const paper = tree.root.findAll(n => n.props.testID === 'receipt-paper' && n.props.onLayout)[0];
  await act(async () =>
    paper.props.onLayout({ nativeEvent: { layout: { width: 320, height: 500 } } }),
  );
  expect(texts()).toContain('RB Co.');

  await fire('Close');
  expect(texts()).toContain('Cash');
  await fire('Cash');
  expect(texts()).toContain('Five thousand rupees only');
});
