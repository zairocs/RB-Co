import { Q } from '@nozbe/watermelondb';
import {
  advancesCollection as advances,
  database,
  documentsCollection as documents,
  notesCollection as notes,
  usersCollection as users,
} from '../jest/testDatabase';

const addClient = (name: string) =>
  database.write(async () => {
    const user = await users.create(u => {
      u.name = name;
      u.phone = '0300-1234567';
      u.totalBalance = 25000;
    });
    await documents.create(d => {
      d.userId = user.id;
      d.title = 'CNIC';
      d.imagePath = `/data/${name}.jpg`;
    });
    await notes.create(n => {
      n.userId = user.id;
      n.content = 'note';
    });
    await advances.create(a => {
      a.userId = user.id;
      a.amount = 500;
    });
    return user;
  });

test('editing a note saves it and leaves the database free for the next write', async () => {
  const note = await database.write(() =>
    notes.create(n => {
      n.userId = 'generic';
      n.content = 'First draft';
    }),
  );
  await note.saveContent('Edited');
  expect((await notes.find(note.id)).content).toBe('Edited');
  await database.write(() => note.destroyPermanently());
});

test('deleting a client removes their records and nobody else’s', async () => {
  const gone = await addClient('gone');
  const kept = await addClient('kept');

  expect(await gone.deleteWithRelated()).toEqual(['/data/gone.jpg']);

  for (const table of [documents, notes, advances]) {
    expect(await table.query(Q.where('user_id', gone.id)).fetchCount()).toBe(0);
    expect(await table.query(Q.where('user_id', kept.id)).fetchCount()).toBe(1);
  }
  expect(await users.query().fetchCount()).toBe(1);
});
