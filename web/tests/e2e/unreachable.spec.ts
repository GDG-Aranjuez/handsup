import { expect, test, type Page } from '@playwright/test';

// Sign-in keeps working; only the database cannot be reached.
const DATABASE = /(localhost|127\.0\.0\.1):8080/;
const block = (page: Page) => page.route(DATABASE, (route) => route.abort());
const unblock = (page: Page) => page.unroute(DATABASE);

// The SDK takes about 10 s to decide it is offline, then backs off between retries.
const SLOW = { timeout: 40_000 };

test.describe('database unreachable on first visit', () => {
  test.setTimeout(100_000);

  test('says it cannot connect, then shows the event', async ({ page }) => {
    await block(page);
    await page.goto('/e/fresonfest-2026?browse');
    await expect(page.getByTestId('event-load-error')).toBeVisible(SLOW);
    await expect(page.getByTestId('event-not-found')).toBeHidden();
    await unblock(page);
    await expect(page.getByRole('link', { name: 'FresON Fest 2026' })).toBeVisible(SLOW);
    await expect(page.getByTestId('event-load-error')).toBeHidden();
  });

  test('only says an event does not exist once the server confirms it', async ({ page }) => {
    await block(page);
    await page.goto('/e/no-such-event');
    await expect(page.getByTestId('event-load-error')).toBeVisible(SLOW);
    await unblock(page);
    await expect(page.getByTestId('event-not-found')).toBeVisible(SLOW);
  });
});
