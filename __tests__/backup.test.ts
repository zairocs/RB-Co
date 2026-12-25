/* Backs up and restores with a real in-memory database and real files on disk */
const fs = require('fs');
const os = require('os');
const path = require('path');
import { advancesCollection, database, documentsCollection, usersCollection } from '../jest/testDatabase';

const mockRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ledger-'));
const files = `${mockRoot}/files`;
const downloads = `${mockRoot}/Download`;
let mockPicked = '';

jest.mock('../src/db', () => require('../jest/testDatabase'));
jest.mock('react-native-fs', () => {
  const f = require('fs');
  const api = {
    get DocumentDirectoryPath() { return `${mockRoot}/files`; },
    get CachesDirectoryPath() { return `${mockRoot}/cache`; },
    get DownloadDirectoryPath() { return `${mockRoot}/Download`; },
    exists: async (p: string) => f.existsSync(p),
    mkdir: async (p: string) => f.mkdirSync(p, { recursive: true }),
    unlink: async (p: string) => f.rmSync(p, { recursive: true }),
    moveFile: async (a: string, b: string) => f.renameSync(a, b),
    copyFile: async (a: string, b: string) => f.cpSync(a, b, { recursive: true }),
    readFile: async (p: string, enc: string) => f.readFileSync(p, enc),
    writeFile: async (p: string, d: string, enc: string) => f.writeFileSync(p, d, enc),
    stat: async (p: string) => ({ size: f.statSync(p).size }),
    readDir: async (p: string) =>
      f.readdirSync(p, { withFileTypes: true }).map((e: any) => ({
        name: e.name,
        path: `${p}/${e.name}`,
        size: 1,
        isFile: () => e.isFile(),
        isDirectory: () => e.isDirectory(),
      })),
  };
  return { __esModule: true, default: api };
});
// A "zip" here is simply a copy of the folder
jest.mock('react-native-zip-archive', () => {
  const copy = async (a: string, b: string) => require('fs').cpSync(a, b, { recursive: true });
  return { zip: copy, unzip: copy };
});
jest.mock('@react-native-documents/picker', () => ({
  types: {},
  errorCodes: {},
  isErrorWithCode: () => false,
  pick: async () => [{ uri: mockPicked, name: 'backup.zip' }],
  keepLocalCopy: async () => {
    require('fs').cpSync(mockPicked, `${mockRoot}/cache/picked.zip`, { recursive: true });
    return [{ status: 'success', localUri: `file://${mockRoot}/cache/picked.zip` }];
  },
}));

const { exportBackup, restoreBackup, applyPendingRestore } = jest.requireActual('../src/utils/exportBackup');
const photo = (id: string) => `${files}/docs/${id}/cnic.jpg`;
const pending = `${files}/pending_restore.json`;

const addClient = (name: string) =>
  database.write(async () => {
    const user = await usersCollection.create(u => {
      u.name = name;
      u.phone = '0300-1234567';
      u.totalBalance = 25000;
    });
    fs.mkdirSync(path.dirname(photo(user.id)), { recursive: true });
    fs.writeFileSync(photo(user.id), `photo of ${name}`);
    await documentsCollection.create(d => {
      d.userId = user.id;
      d.title = 'CNIC';
      d.imagePath = photo(user.id);
    });
    await advancesCollection.create(a => {
      a.userId = user.id;
      a.amount = 1234.5;
      a.description = 'عید advance ✓';
    });
    return user.id;
  });
const names = async () => (await usersCollection.query().fetch()).map(u => u.name).sort();
const editBackup = (edit: (dump: any) => void) => {
  const file = `${mockPicked}/ledger.json`;
  const dump = JSON.parse(fs.readFileSync(file, 'utf8'));
  edit(dump);
  fs.writeFileSync(file, JSON.stringify(dump));
};

beforeEach(async () => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  fs.rmSync(mockRoot, { recursive: true, force: true });
  for (const dir of ['files', 'cache', 'Download']) fs.mkdirSync(`${mockRoot}/${dir}`, { recursive: true });
  await database.write(() => database.unsafeResetDatabase());
});
afterEach(() => jest.restoreAllMocks());
afterAll(() => fs.rmSync(mockRoot, { recursive: true, force: true }));

test('a backup brings back every record and photo exactly', async () => {
  const id = await addClient('Ali');
  const before = (await advancesCollection.query().fetch())[0]._raw;
  mockPicked = await exportBackup();
  expect(mockPicked.startsWith(downloads)).toBe(true);
  expect(fs.readdirSync(`${mockRoot}/cache`)).toEqual([]); // no copy left behind

  await database.write(() => database.unsafeResetDatabase());
  fs.rmSync(`${files}/docs`, { recursive: true });
  await addClient('Added later');

  expect(await restoreBackup()).toBe('restored');
  expect(await names()).toEqual(['Ali']);
  expect((await advancesCollection.query().fetch())[0]._raw).toMatchObject({
    id: before.id,
    user_id: id,
    amount: 1234.5,
    description: 'عید advance ✓',
    created_at: (before as any).created_at,
  });
  expect(fs.readFileSync(photo(id), 'utf8')).toBe('photo of Ali');
  expect(fs.readdirSync(files)).toEqual(['docs']);
});

test('records added after a restore survive the next launch', async () => {
  await addClient('Ali');
  mockPicked = await exportBackup();
  await restoreBackup();
  await addClient('New');
  expect(await applyPendingRestore()).toBe(false);
  expect(await names()).toEqual(['Ali', 'New']);
});

test('a failed restore keeps the current records and photos', async () => {
  await addClient('Old');
  mockPicked = await exportBackup();
  await database.write(() => database.unsafeResetDatabase());
  fs.rmSync(`${files}/docs`, { recursive: true });
  const id = await addClient('Current');

  jest.spyOn(database, 'batch').mockRejectedValueOnce(new Error('disk full'));
  await expect(restoreBackup()).rejects.toThrow('Your current records were kept');
  expect(await names()).toEqual(['Current']);
  expect(fs.readFileSync(photo(id), 'utf8')).toBe('photo of Current');
  expect(fs.readdirSync(files)).toEqual(['docs']);
});

test.each([
  ['damaged', (d: any) => { delete d.data.users[0].id; }, 'damaged'],
  ['incomplete', (d: any) => { delete d.data.notes; }, 'no notes'],
  ['newer', (d: any) => { d.version = 99; }, 'newer version'],
])('a %s backup is refused before anything changes', async (_, edit, message) => {
  await addClient('Current');
  mockPicked = await exportBackup();
  editBackup(edit);
  await expect(restoreBackup()).rejects.toThrow(message);
  expect(await names()).toEqual(['Current']);
  expect(fs.existsSync(pending)).toBe(false);
});

test('a restore cut off half way finishes on the next launch', async () => {
  await addClient('Backed up');
  mockPicked = await exportBackup();
  const id = (await usersCollection.query().fetch())[0].id;
  await database.write(() => database.unsafeResetDatabase());
  fs.writeFileSync(photo(id), 'other');

  // The state on disk just after the marker is written
  fs.cpSync(`${mockPicked}/ledger.json`, pending);
  fs.cpSync(`${mockPicked}/media`, `${files}/restore_incoming`, { recursive: true });
  expect(await applyPendingRestore()).toBe(true);
  expect(await names()).toEqual(['Backed up']);
  expect(fs.readFileSync(photo(id), 'utf8')).toBe('photo of Backed up');
  expect(fs.readdirSync(files)).toEqual(['docs']);
});

test('photos are found again when the app lives in another folder', async () => {
  const id = await addClient('Ali');
  mockPicked = await exportBackup();
  editBackup(d => {
    d.data.documents[0].image_path = `/data/user/10/com.old/files/docs/${id}/cnic.jpg`;
  });
  await restoreBackup();
  expect((await documentsCollection.query().fetch())[0].imagePath).toBe(photo(id));
});
