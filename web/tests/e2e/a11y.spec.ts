import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { EVENT, TALK, login, newUser } from './helpers';

/** Fails on serious and critical WCAG 2.1 A/AA violations. */
async function audit(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  const bad = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`accessibility, ${scheme}`, () => {
    test.use({ colorScheme: scheme });

    test('attendee pages', async ({ page }) => {
      await page.goto(`/e/${EVENT}?browse=1`);
      await page.getByTestId('agenda-item').first().waitFor();
      await audit(page);
      await page.goto(`/e/${EVENT}/t/${TALK}`);
      await page.getByTestId('my-pseudonym').waitFor();
      await audit(page);
    });
  });
}

test('stage and organizer pages', async ({ browser }) => {
  const { ctx, page } = await newUser(browser, { desktop: true });
  await page.goto(`/stage/${EVENT}/auditorio`);
  await page.getByTestId('stage').waitFor();
  await audit(page);
  await page.goto('/admin');
  await page.getByTestId('dev-login').waitFor();
  await audit(page);
  await login(page);
  await page.goto(`/admin/e/${EVENT}`);
  await page.getByTestId('admin-talk').first().waitFor();
  await audit(page);
  await page.goto(`/admin/e/${EVENT}/live/${TALK}`);
  await page.getByTestId('queue-title').waitFor();
  await audit(page);
  await ctx.close();
});

test('no page breaks the content security policy', async ({ browser }) => {
  const { ctx, page } = await newUser(browser, { desktop: true });
  const blocked: string[] = [];
  page.on('console', (m) => m.text().includes('Content Security Policy') && blocked.push(m.text()));
  await login(page);
  for (const path of [`/e/${EVENT}/t/${TALK}`, `/stage/${EVENT}/auditorio`, `/admin/e/${EVENT}/setup`]) {
    await page.goto(path);
    await page.waitForLoadState('load');
    await page.locator('h1').first().waitFor();
  }
  // the dev server sends the policy as a header; the build writes it as a <meta> tag
  const policy = (await page.goto('/admin'))?.headers()['content-security-policy'];
  expect(policy).toContain("default-src 'self'");
  // Firestore loads this pixel to tell a network problem from a server problem
  expect(policy).toMatch(/img-src[^;]*https:\/\/www\.google\.com\/images\/cleardot\.gif/);
  expect(blocked).toEqual([]);
  await ctx.close();
});
