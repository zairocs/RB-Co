/**
 * @format
 */

import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { NativeModules, Text } from 'react-native';
import App from '../App';
import { useAuthStore } from '../src/store/useAuthStore';

const textOf = (tree: ReactTestRenderer.ReactTestRenderer) =>
  tree.root
    .findAllByType(Text)
    .map(node => [node.props.children].flat(Infinity).join(''))
    .join('|');

const press = (tree: ReactTestRenderer.ReactTestRenderer, digit: string) =>
  act(async () => {
    const label = tree.root.findAllByType(Text).find(n => n.props.children === digit)!;
    let node: ReactTestRenderer.ReactTestInstance | null = label;
    while (node && !node.props.onPress) node = node.parent;
    await node!.props.onPress({});
  });

test('sets a PIN, rejects a mismatch, and opens the client list', async () => {
  const perform = jest.fn();
  NativeModules.HapticsModule = { perform };

  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });
  expect(textOf(tree)).toContain('Create a PIN');

  for (const d of ['1', '2', '3', '4']) await press(tree, d);
  expect(textOf(tree)).toContain('Enter it again');

  for (const d of ['1', '2', '3', '5']) await press(tree, d);
  expect(textOf(tree)).toContain("The PINs didn't match");
  expect(perform).toHaveBeenCalledWith('error');

  for (const d of ['1', '2', '3', '4', '1', '2', '3', '4']) await press(tree, d);
  await act(async () => { await new Promise<void>(r => setTimeout(() => r(), 500)); });
  expect(useAuthStore.getState().isLocked).toBe(false);
  expect(perform).toHaveBeenCalledWith('success');
  expect(textOf(tree)).toContain('Add your first client');

  await act(async () => tree.unmount());
});
