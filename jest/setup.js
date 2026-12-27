/* eslint-env jest */
// Stand-ins for native modules, which don't exist under Jest
import 'react-native-gesture-handler/jestSetup';

jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('react-native-mmkv', () => {
  const values = new Map();
  return {
    createMMKV: () => ({
      getBoolean: key => values.get(key),
      getString: key => values.get(key),
      set: (key, value) => values.set(key, value),
      remove: key => values.delete(key),
    }),
  };
});
jest.mock('react-native-fs', () => ({
  DocumentDirectoryPath: '/data',
  exists: jest.fn(async () => false),
  unlink: jest.fn(async () => {}),
  mkdir: jest.fn(async () => {}),
  copyFile: jest.fn(async () => {}),
}));
jest.mock('react-native-biometrics', () => ({
  __esModule: true,
  default: class {
    isSensorAvailable = async () => ({ available: false });
  },
}));
jest.mock('react-native-vector-icons/Ionicons', () => 'Icon');
jest.mock('react-native-image-picker', () => ({}));
jest.mock('react-native-permissions', () => ({ PERMISSIONS: { ANDROID: {}, IOS: {} }, RESULTS: {} }));
jest.mock('react-native-image-zoom-viewer', () => 'ImageViewer');
jest.mock('react-native-zip-archive', () => ({}));
jest.mock('@react-native-documents/picker', () => ({}));
jest.mock('../src/utils/exportBackup', () => ({
  applyPendingRestore: jest.fn(async () => {}),
  exportBackup: jest.fn(),
  restoreBackup: jest.fn(),
}));
jest.mock('../src/db', () => {
  const empty = {
    observe: () => empty,
    observeWithColumns: () => empty,
    subscribe: next => {
      next([]);
      return { unsubscribe: () => {} };
    },
  };
  const collection = { query: () => empty };
  return {
    database: {},
    usersCollection: collection,
    notesCollection: collection,
    documentsCollection: collection,
    advancesCollection: collection,
  };
});
