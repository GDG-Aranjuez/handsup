import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { Timestamp, getFirestore } from 'firebase-admin/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { previewDate, purge } from '../purge.mjs';

const PROJECT = 'handsup-purge';
let app, db, auth;

const day = 24 * 60 * 60 * 1000;
const END = new Date('2026-10-24T18:00:00Z');
const DUE = new Date(END.getTime() + 90 * day);
const at = (d) => Timestamp.fromDate(d);
const set = (path, data = {}) => db.doc(path).set(data);
const has = async (path) => (await db.doc(path).get()).exists;
const userExists = (uid) => auth.getUser(uid).then(() => true, () => false);

beforeAll(() => {
  app = initializeApp({ projectId: PROJECT }, 'purge-test');
  db = getFirestore(app);
  auth = getAuth(app);
});
afterAll(() => deleteApp(app));

beforeEach(async () => {
  for (const [host, path] of [
    [process.env.FIRESTORE_EMULATOR_HOST, `emulator/v1/projects/${PROJECT}/databases/(default)/documents`],
    [process.env.FIREBASE_AUTH_EMULATOR_HOST, `emulator/v1/projects/${PROJECT}/accounts`],
  ]) {
    await fetch(`http://${host}/${path}`, { method: 'DELETE' });
  }
  for (const uid of ['solo', 'twice', 'speaker']) await auth.createUser({ uid });
  await auth.createUser({ uid: 'google', email: 'a@example.com' });

  await set('events/old', { name: 'Old' });
  await set('events/old/rooms/main', { name: 'Main' });
  await set('events/old/organizers/org@example.com');
  await set('events/old/talks/AAAAA', { end: at(END) });
  await set('events/old/talks/AAAAA/questions/solo_1', { authorUid: 'solo' });
  await set('events/old/talks/AAAAA/votes/twice_solo_1', { uid: 'twice' });
  // left behind by a deleted talk
  await set('events/old/talks/GONEX/questions/google_1', { authorUid: 'google' });
  await set('events/old/talkSecrets/GONEX', { speakerKey: 'k'.repeat(32) });
  await set(`speakerKeys/${'k'.repeat(32)}`, { eventId: 'old', talkId: 'GONEX' });
  await set('speakerSessions/speaker', { eventId: 'old' });
  await set('events/old/pseudonyms/ada', { uid: 'solo' });
  for (const uid of ['solo', 'twice', 'google']) {
    await set(`events/old/attendees/${uid}`, { pseudonym: uid });
    await set(`users/${uid}`, { pseudonym: uid });
  }

  await set('events/next', { name: 'Next' });
  await set('events/next/talks/BBBBB', { end: at(new Date(DUE.getTime() + day)) });
  await set('events/next/attendees/twice', { pseudonym: 'twice' });
});

const run = (over = {}) => purge({ db, auth, now: DUE, apply: true, ...over });

describe('retention purge', () => {
  it('only previews a later date, never deletes with it', () => {
    expect(previewDate('2027-01-23', false)).toEqual(new Date('2027-01-23T00:00:00Z'));
    expect(() => previewDate('2027-01-23', true)).toThrow(/preview/);
    expect(() => previewDate('soon', false)).toThrow(/YYYY-MM-DD/);
  });

  it('does nothing before the Retention period ends', async () => {
    const report = await run({ now: new Date(DUE.getTime() - 1) });
    expect(report.documents).toBe(0);
    expect(await has('events/old/attendees/solo')).toBe(true);
  });

  it('counts but does not delete on a dry run', async () => {
    const report = await run({ apply: false });
    // 2 questions, 1 vote, 1 claim, 1 secret, 1 key, 1 session, 2 users/{uid}, 3 attendees
    expect(report.documents).toBe(12);
    expect(report.accounts).toBe(2);
    expect(await has('events/old/talks/AAAAA/questions/solo_1')).toBe(true);
    expect(await userExists('solo')).toBe(true);
  });

  it('erases attendee data, including orphans, and keeps the Event, Rooms and Talks', async () => {
    const report = await run();
    expect(report).toMatchObject({ documents: 12, accounts: 2, complete: true });
    for (const gone of [
      'events/old/talks/AAAAA/questions/solo_1',
      'events/old/talks/AAAAA/votes/twice_solo_1',
      'events/old/talks/GONEX/questions/google_1',
      'events/old/talkSecrets/GONEX',
      `speakerKeys/${'k'.repeat(32)}`,
      'speakerSessions/speaker',
      'events/old/pseudonyms/ada',
      'events/old/attendees/solo',
      'users/solo',
      'users/google',
    ]) {
      expect(await has(gone), gone).toBe(false);
    }
    for (const kept of ['events/old', 'events/old/rooms/main', 'events/old/talks/AAAAA', 'events/old/organizers/org@example.com', 'events/next/attendees/twice', 'users/twice']) {
      expect(await has(kept), kept).toBe(true);
    }
    expect(await userExists('solo')).toBe(false);
    expect(await userExists('speaker')).toBe(false);
    expect(await userExists('twice')).toBe(true); // also attends another Event
    expect(await userExists('google')).toBe(true); // a real account, not an anonymous one
  });

  it('stops at the delete cap and finishes on later runs', async () => {
    let report = await run({ maxDeletes: 5 });
    expect(report).toMatchObject({ documents: 5, complete: false });
    while (!report.complete) report = await run({ maxDeletes: 5 });
    expect(await has('users/solo')).toBe(false);
    expect(await userExists('solo')).toBe(false);
    expect(await has('events/old/attendees/solo')).toBe(false);
  });

  it('erases what a deleted Event left behind', async () => {
    await set('events/ghost/attendees/nobody', { pseudonym: 'x' });
    await run({ now: END });
    expect(await has('events/ghost/attendees/nobody')).toBe(false);
  });
});
