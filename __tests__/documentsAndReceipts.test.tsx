import React from 'react';
import ReactTestRenderer, { act, ReactTestInstance } from 'react-test-renderer';
import { Alert, Text, TextInput } from 'react-native';
import RNFS from 'react-native-fs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DocumentsScreen } from '../src/screens/DocumentsScreen';
import { ReceiptsScreen } from '../src/screens/ReceiptsScreen';
import { receiptNumber } from '../src/utils/formatters';
import {
  advancesCollection,
  database,
  documentsCollection,
  usersCollection,
} from '../jest/testDatabase';

const mockLaunchLibrary = jest.fn();

jest.mock('../src/db', () => require('../jest/testDatabase'));
jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: (...args: unknown[]) => mockLaunchLibrary(...args),
}));
jest.mock('../src/hooks/usePermissions', () => ({
  usePermissions: () => ({
    requestCamera: async () => true,
    requestMediaImages: async () => true,
  }),
}));

let tree: ReactTestRenderer.ReactTestRenderer;
const settle = () =>
  act(async () => {
    await new Promise<void>(r => setTimeout(() => r(), 600));
  });
const render = async (node: React.ReactElement) => {
  await act(async () => {
    tree = ReactTestRenderer.create(<SafeAreaProvider>{node}</SafeAreaProvider>);
  });
  await settle();
};
const textOf = (n: ReactTestInstance) => [n.props.children].flat(Infinity).join('');
const texts = () => tree.root.findAllByType(Text).map(textOf);
const press = async (target: string) => {
  let node: ReactTestInstance | null =
    tree.root.findAll(n => n.props.accessibilityLabel === target && n.props.onPress)[0] ??
    tree.root.findAllByType(Text).filter(n => textOf(n) === target).pop() ??
    null;
  while (node && !node.props.onPress) node = node.parent;
  if (!node) throw new Error(`Nothing to press for "${target}"`);
  await act(async () => node!.props.onPress({}));
  await settle();
};
const pick = (count: number) =>
  mockLaunchLibrary.mockImplementation((_options, done) =>
    done({ assets: Array.from({ length: count }, (_, i) => ({ uri: `file:///tmp/${i}.jpg` })) }),
  );
const chooseFromGallery = async () => {
  await press('Add document');
  await press('Choose from gallery');
};
const savedDocs = async () =>
  (await documentsCollection.query().fetch()).sort((a, b) => a.title.localeCompare(b.title));

beforeEach(() => {
  jest.clearAllMocks();
  (RNFS.copyFile as jest.Mock).mockImplementation(async () => {});
});
afterEach(async () => {
  await act(async () => tree.unmount());
  await database.write(() => database.unsafeResetDatabase());
});

test('several gallery photos are saved at once, each with its own file and title', async () => {
  pick(3);
  await render(<DocumentsScreen userId="u1" />);
  await chooseFromGallery();
  expect(mockLaunchLibrary.mock.calls[0][0].selectionLimit).toBe(0);

  await act(async () => tree.root.findByType(TextInput).props.onChangeText('CNIC'));
  await press('Save 3 documents');
  // Closing again while the sheet fades out must not delete what was just saved
  await act(async () =>
    tree.root.findAll(n => n.props.title === 'Name this document' && n.props.onClose)[0].props.onClose(),
  );
  expect(RNFS.unlink).not.toHaveBeenCalled();

  const docs = await savedDocs();
  expect(docs.map(d => d.title)).toEqual(['CNIC 1', 'CNIC 2', 'CNIC 3']);
  expect(docs.every(d => d.userId === 'u1')).toBe(true);
  expect(new Set(docs.map(d => d.imagePath)).size).toBe(3);
});

test('one photo keeps the title exactly as typed', async () => {
  pick(1);
  await render(<DocumentsScreen userId="u1" />);
  await chooseFromGallery();
  await act(async () => tree.root.findByType(TextInput).props.onChangeText('Contract'));
  await press('Save document');
  expect((await savedDocs()).map(d => d.title)).toEqual(['Contract']);
});

test('if one photo cannot be copied, none is added and no copy is left behind', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  (RNFS.exists as jest.Mock).mockResolvedValue(true);
  (RNFS.copyFile as jest.Mock)
    .mockResolvedValueOnce(undefined)
    .mockRejectedValueOnce(new Error('No space left'));
  pick(2);
  await render(<DocumentsScreen userId="u1" />);
  await chooseFromGallery();

  expect(alert).toHaveBeenCalledWith('Could not add the photo', 'No space left');
  const firstCopy = (RNFS.copyFile as jest.Mock).mock.calls[0][1];
  expect(RNFS.unlink).toHaveBeenCalledWith(firstCopy);
  expect(await savedDocs()).toEqual([]);
  (RNFS.exists as jest.Mock).mockResolvedValue(false);
});

test('receipts can be found by their ID', async () => {
  const user = await database.write(() =>
    usersCollection.create(u => {
      u.name = 'Ali';
      u.phone = '0300-1234567';
      u.totalBalance = 25000;
    }),
  );
  const times = { First: 1790000111222, Second: 1790000333444 };
  await database.write(async () => {
    for (const [description, at] of Object.entries(times)) {
      await advancesCollection.create(a => {
        a.userId = user.id;
        a.amount = 1000;
        a.description = description;
        (a as any)._raw.created_at = at;
      });
    }
  });
  await render(<ReceiptsScreen userId={user.id} />);
  const type = async (query: string) => {
    await act(async () => tree.root.findByType(TextInput).props.onChangeText(query));
    await settle();
  };
  const shown = () => texts().filter(t => t in times);

  expect(shown().sort()).toEqual(['First', 'Second']);
  expect(receiptNumber(times.First)).toBe('REC-111222');
  for (const query of ['111222', 'REC-111222', 'rec 1112', ' 1222 ']) {
    await type(query);
    expect(shown()).toEqual(['First']);
  }
  await type('999999');
  expect(shown()).toEqual([]);
  expect(texts()).toContain('No matching receipts');
  await press('Clear search');
  expect(shown().sort()).toEqual(['First', 'Second']);
});
