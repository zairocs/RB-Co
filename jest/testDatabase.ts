// A real WatermelonDB held in memory, for tests
import { Database } from '@nozbe/watermelondb';
import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs';
import { schema } from '../src/db/schema';
import { User } from '../src/db/models/User';
import { Document } from '../src/db/models/Document';
import { Note } from '../src/db/models/Note';
import { AdvanceEntry } from '../src/db/models/AdvanceEntry';

export const database = new Database({
  adapter: new LokiJSAdapter({
    schema,
    useWebWorker: false,
    useIncrementalIndexedDB: false,
    extraLokiOptions: { autosave: false },
  }),
  modelClasses: [User, Document, Note, AdvanceEntry],
});

export const usersCollection = database.get<User>('users');
export const documentsCollection = database.get<Document>('documents');
export const notesCollection = database.get<Note>('notes');
export const advancesCollection = database.get<AdvanceEntry>('advance_entries');
