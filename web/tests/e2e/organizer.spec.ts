import { expect, test, type Page } from '@playwright/test';
import { adminDoc, adminSet, login, newUser } from './helpers';

// Edge cases of the organizer tools, each on its own freshly written Event.
const CREATED = new Date('2026-01-01T00:00:00Z');

async function makeEvent(id: string, live = false) {
  await adminSet(`events/${id}`, {
    name: id,
    branding: { primary: '#d91e5b', accent: '#1e6ad9' },
    settings: { voting: true, defaultSort: 'votes', preApproval: false, graceMin: 10 },
    createdAt: CREATED,
  });
  await adminSet(`events/${id}/rooms/main`, { name: 'Main', order: 0, liveTalkId: live ? 'AAAAA' : null });
  for (const [code, state] of [
    ['AAAAA', live ? 'live' : 'scheduled'],
    ['BBBBB', 'scheduled'],
  ]) {
    await adminSet(`events/${id}/talks/${code}`, {
      title: `Talk ${code}`,
      speakers: '',
      roomId: 'main',
      start: new Date('2027-05-01T08:00:00Z'),
      end: new Date('2027-05-01T09:00:00Z'),
      state,
      questionsClosed: false,
    });
  }
}

const question = (path: string, status: string, delivery: string) =>
  adminSet(path, {
    text: path,
    delivery,
    authorUid: 'u1',
    pseudonym: 'Ada Curie',
    status,
    votes: 0,
    createdAt: CREATED,
  });

const row = (page: Page, code: string) => page.locator(`[data-testid=admin-talk][data-code=${code}]`);

async function organizer(browser: import('@playwright/test').Browser) {
  const u = await newUser(browser, { desktop: true });
  await login(u.page, 'superadmin@handsup.test');
  return u;
}

async function setupTab(page: Page, event: string, tab: string) {
  await page.goto(`/admin/e/${event}/setup`);
  await page.getByTestId(`setup-tab-${tab}`).click();
}

test('deleting a live talk frees its room and removes its questions', async ({ browser }) => {
  await makeEvent('bug-delete', true);
  await question('events/bug-delete/talks/AAAAA/questions/u1_1', 'open', 'read');
  const { ctx, page } = await organizer(browser);
  await setupTab(page, 'bug-delete', 'talks');
  const talk = page.getByTestId('setup-talk').filter({ hasText: 'AAAAA' });
  await talk.getByRole('button', { name: 'Eliminar' }).click();
  await talk.getByRole('button', { name: '¿Seguro?' }).click();
  await expect.poll(() => adminDoc('events/bug-delete/talks/AAAAA')).toBeNull();
  await expect.poll(() => adminDoc('events/bug-delete/talks/AAAAA/questions/u1_1')).toBeNull();
  await expect.poll(async () => (await adminDoc('events/bug-delete/rooms/main'))?.liveTalkId).toBeNull();
  await ctx.close();
});

test('going live works when the room points at a talk that is gone', async ({ browser }) => {
  await makeEvent('bug-golive');
  await adminSet('events/bug-golive/rooms/main', { name: 'Main', order: 0, liveTalkId: 'CCCCC' });
  const { ctx, page } = await organizer(browser);
  await page.goto('/admin/e/bug-golive');
  await row(page, 'BBBBB').getByTestId('go-live').click();
  await expect.poll(async () => (await adminDoc('events/bug-golive/talks/BBBBB'))?.state).toBe('live');
  await expect(row(page, 'BBBBB').getByTestId('end-talk')).toBeVisible();
  await ctx.close();
});

test('re-importing a talk keeps it live', async ({ browser }) => {
  await makeEvent('bug-import', true);
  const { ctx, page } = await organizer(browser);
  await setupTab(page, 'bug-import', 'data');
  await page.getByTestId('import-text').fill(
    JSON.stringify({
      rooms: [
        { id: 'main', name: 'Main' },
        { id: 'other', name: 'Other' },
      ],
      talks: [
        { code: 'AAAAA', title: 'Renamed', room: 'other', start: '2027-05-01T10:00:00Z', end: '2027-05-01T11:00:00Z' },
      ],
    }),
  );
  await page.getByTestId('run-import').click();
  await expect.poll(async () => (await adminDoc('events/bug-import/talks/AAAAA'))?.title).toBe('Renamed');
  const talk = await adminDoc('events/bug-import/talks/AAAAA');
  expect(talk).toMatchObject({ state: 'live', roomId: 'main' });
  await ctx.close();
});

test('saving settings keeps the creation date', async ({ browser }) => {
  await makeEvent('bug-settings');
  const { ctx, page } = await organizer(browser);
  await setupTab(page, 'bug-settings', 'settings');
  await page.getByTestId('set-preapproval').check();
  await page.getByTestId('save-settings').click();
  await expect.poll(async () => (await adminDoc('events/bug-settings'))?.settings?.preApproval).toBe(true);
  expect((await adminDoc('events/bug-settings'))?.createdAt).toBeTruthy();
  await ctx.close();
});

test('only one question is on stage, even with a delivery filter', async ({ browser }) => {
  await makeEvent('bug-stage', true);
  const questions = 'events/bug-stage/talks/AAAAA/questions';
  await question(`${questions}/u1_1`, 'onstage', 'read');
  await question(`${questions}/u1_2`, 'open', 'speak');
  const { ctx, page } = await organizer(browser);
  await page.goto('/admin/e/bug-stage/live/AAAAA');
  await page.getByTestId('filter-speak').click();
  await page.getByTestId('act-stage').click();
  await expect.poll(async () => (await adminDoc(`${questions}/u1_2`))?.status).toBe('onstage');
  expect((await adminDoc(`${questions}/u1_1`))?.status).toBe('answered');
  await ctx.close();
});

test('erasing attendee data leaves no trace of who asked', async ({ browser }) => {
  await makeEvent('bug-erase');
  await question('events/bug-erase/talks/AAAAA/questions/u1_1', 'answered', 'read');
  await adminSet('events/bug-erase/attendees/u1', { pseudonym: 'Ada Curie', qCount: 1 });
  const { ctx, page } = await organizer(browser);
  await setupTab(page, 'bug-erase', 'data');
  await page.getByTestId('purge').click();
  await page.getByTestId('purge').click();
  await expect.poll(() => adminDoc('events/bug-erase/talks/AAAAA/questions/u1_1')).toBeNull();
  await expect.poll(() => adminDoc('events/bug-erase/attendees/u1')).toBeNull();
  expect(await adminDoc('events/bug-erase/talks/AAAAA')).toBeTruthy();
  await ctx.close();
});

test('an unknown address shows the error page', async ({ page }) => {
  await page.goto('/nope/at/all');
  await expect(page.getByTestId('error-page')).toContainText('Esta página no existe');
});

test('a long unbroken question fits the room screen', async ({ browser }) => {
  await makeEvent('bug-wide', true);
  await question('events/bug-wide/talks/AAAAA/questions/u1_1', 'onstage', 'read');
  await adminSet('events/bug-wide/talks/AAAAA/questions/u1_1', {
    text: 'x'.repeat(280),
    status: 'onstage',
    authorUid: 'u1',
    pseudonym: 'Ada Curie',
    delivery: 'read',
    votes: 0,
    createdAt: CREATED,
  });
  const { ctx, page } = await newUser(browser, { desktop: true });
  await page.goto('/stage/bug-wide/main');
  await expect(page.getByTestId('stage-question')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await ctx.close();
});

test('the room screen says when its address is wrong', async ({ browser }) => {
  await makeEvent('bug-room');
  await adminSet('events/bug-room/rooms/other', { name: 'Other', order: 1, liveTalkId: null });
  const { ctx, page } = await newUser(browser, { desktop: true });
  await page.goto('/stage/bug-room/nope');
  await expect(page.getByTestId('stage-unknown')).toBeVisible();
  await page.goto('/stage/no-such-event/main');
  await expect(page.getByTestId('stage-unknown')).toBeVisible();
  await ctx.close();
});

test('an ended talk points to the one now live in its room', async ({ browser }) => {
  await makeEvent('bug-next');
  await adminSet('events/bug-next/talks/AAAAA', {
    title: 'Talk AAAAA',
    speakers: '',
    roomId: 'main',
    start: new Date('2027-05-01T08:00:00Z'),
    end: new Date('2027-05-01T09:00:00Z'),
    state: 'ended',
    questionsClosed: false,
  });
  const { ctx, page } = await newUser(browser);
  await page.goto('/e/bug-next/t/AAAAA');
  await expect(page.getByTestId('talk-title')).toBeVisible();
  await expect(page.getByTestId('now-live')).toHaveCount(0);
  await adminSet('events/bug-next/talks/BBBBB', {
    title: 'Talk BBBBB',
    speakers: '',
    roomId: 'main',
    start: new Date('2027-05-01T09:00:00Z'),
    end: new Date('2027-05-01T10:00:00Z'),
    state: 'live',
    questionsClosed: false,
  });
  await page.getByTestId('now-live').click();
  await expect(page.getByTestId('talk-title')).toHaveText('Talk BBBBB');
  await ctx.close();
});
