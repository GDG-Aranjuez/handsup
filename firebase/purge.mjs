// Erases what Attendees generated for an Event once its Retention period ends (docs/runbooks/purge.md).
// The Event, its Rooms, Talks and organizers stay. Dry run unless --apply.
//
//   gcloud auth application-default login          # or set GOOGLE_APPLICATION_CREDENTIALS
//   node purge.mjs --project handsup-5f58e [--apply] [--max-deletes 5000] [--as-of 2027-01-23]
//
// Output is counts only: CI logs of this repository are public.
import { fileURLToPath } from 'node:url';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

export const RETENTION_DAYS = 90;
const DAY = 24 * 60 * 60 * 1000;
// Spark allows 20,000 deletes a day; leave room for the app itself.
const MAX_DELETES = 5000;

/** Latest scheduled or actual end of any Talk, or null when the Event has none. */
async function eventEnd(eventRef) {
  const talks = await eventRef.collection('talks').get();
  const times = talks.docs.flatMap((t) => [t.get('end'), t.get('endedAt')]).filter(Boolean).map((t) => t.toMillis());
  return times.length ? Math.max(...times) : null;
}

/** Collects what one Event holds, in the order it must be deleted. */
async function collect(db, eventRef) {
  const eventId = eventRef.id;
  const refs = [];
  const uids = new Set();

  // listDocuments also returns talks that were deleted but still have questions or votes.
  for (const talk of await eventRef.collection('talks').listDocuments()) {
    const [votes, questions] = await Promise.all([talk.collection('votes').get(), talk.collection('questions').get()]);
    votes.forEach((d) => (refs.push(d.ref), uids.add(d.get('uid'))));
    questions.forEach((d) => (refs.push(d.ref), uids.add(d.get('authorUid'))));
  }
  (await eventRef.collection('pseudonyms').get()).forEach((d) => (refs.push(d.ref), uids.add(d.get('uid'))));
  (await eventRef.collection('talkSecrets').get()).forEach((d) => refs.push(d.ref));
  (await db.collection('speakerKeys').where('eventId', '==', eventId).get()).forEach((d) => refs.push(d.ref));
  const sessions = await db.collection('speakerSessions').where('eventId', '==', eventId).get();
  sessions.forEach((d) => uids.add(d.id));
  const attendees = await eventRef.collection('attendees').get();
  attendees.forEach((d) => uids.add(d.id));
  uids.delete('');
  uids.delete(undefined);

  // Attendee docs and sessions go last: they are how a capped run finds the accounts again.
  return { refs, last: [...sessions.docs, ...attendees.docs].map((d) => d.ref), uids: [...uids] };
}

/** The uids that do not take part in any other Event. */
async function onlyHere(db, events, eventId, uids) {
  const others = events.filter((e) => e.id !== eventId);
  if (!others.length || !uids.length) return uids;
  const out = [];
  for (const uid of uids) {
    const snaps = await db.getAll(...others.map((e) => e.collection('attendees').doc(uid)));
    if (!snaps.some((s) => s.exists)) out.push(uid);
  }
  return out;
}

async function anonymousOnly(auth, uids) {
  const out = [];
  for (let i = 0; i < uids.length; i += 100) {
    const { users } = await auth.getUsers(uids.slice(i, i + 100).map((uid) => ({ uid })));
    out.push(...users.filter((u) => !u.email && u.providerData.length === 0).map((u) => u.uid));
  }
  return out;
}

export async function purge({ db, auth, now = new Date(), apply = false, maxDeletes = MAX_DELETES, log = () => {} }) {
  const report = { events: 0, documents: 0, accounts: 0, complete: true };
  let budget = apply ? maxDeletes : Infinity;
  const events = await db.collection('events').listDocuments();

  async function remove(refs) {
    const take = refs.slice(0, budget);
    if (take.length < refs.length) report.complete = false;
    if (apply) {
      for (let i = 0; i < take.length; i += 400) {
        const batch = db.batch();
        take.slice(i, i + 400).forEach((ref) => batch.delete(ref));
        await batch.commit();
      }
    }
    budget -= take.length;
    report.documents += take.length;
    return take.length === refs.length;
  }

  for (const eventRef of events) {
    if ((await eventRef.get()).exists) {
      const end = await eventEnd(eventRef);
      if (end === null) {
        log(`${eventRef.id}: no talks, cannot tell when it ended; skipped`);
        continue;
      }
      if (now.getTime() < end + RETENTION_DAYS * DAY) continue;
    }
    const { refs, last, uids } = await collect(db, eventRef);
    if (!refs.length && !last.length) continue;
    report.events++;
    if (!(await remove(refs))) break;

    const gone = await onlyHere(db, events, eventRef.id, uids);
    const prefs = gone.length ? await db.getAll(...gone.map((uid) => db.collection('users').doc(uid))) : [];
    if (!(await remove(prefs.filter((s) => s.exists).map((s) => s.ref)))) break;
    const accounts = await anonymousOnly(auth, gone);
    report.accounts += accounts.length;
    if (apply) {
      for (let i = 0; i < accounts.length; i += 1000) await auth.deleteUsers(accounts.slice(i, i + 1000));
    }
    if (!(await remove(last))) break;
    log(`${eventRef.id}: ${apply ? 'erased' : 'would erase'} (running total ${report.documents} documents)`);
  }
  return report;
}

/** `--as-of 2027-01-23` previews what a later run would erase. It never deletes. */
export function previewDate(value, apply) {
  if (value === undefined) return new Date();
  if (apply) throw new Error('--as-of is a preview: it cannot be combined with --apply');
  const date = new Date(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(date.getTime())) throw new Error('--as-of takes YYYY-MM-DD');
  return date;
}

async function main() {
  const args = process.argv.slice(2);
  const one = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined);
  const project = one('--project');
  const maxDeletes = Number(one('--max-deletes') ?? MAX_DELETES);
  if (!project || !Number.isInteger(maxDeletes) || maxDeletes < 1) {
    console.error('usage: node purge.mjs --project <id> [--apply] [--max-deletes <n>] [--as-of <YYYY-MM-DD>]');
    process.exit(1);
  }
  const apply = args.includes('--apply');
  const now = previewDate(one('--as-of'), apply);
  const app = initializeApp({ credential: applicationDefault(), projectId: project });
  const report = await purge({ db: getFirestore(app), auth: getAuth(app), now, apply, maxDeletes, log: console.log });
  console.log(`${apply ? 'erased' : 'DRY RUN, would erase'}: ${report.documents} documents, ${report.accounts} anonymous accounts, ${report.events} events`);
  if (!report.complete) console.log('delete cap reached: the next run continues');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
