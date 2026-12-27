import { expect, test, type Page } from '@playwright/test';
import pg from 'pg';

const db = new pg.Pool({
  connectionString: process.env.E2E_DATABASE_URL ?? 'postgresql://localhost/marea_e2e',
});
test.beforeEach(() => db.query('TRUNCATE bookings, sessions'));
test.afterAll(() => db.end());

async function choose(page: Page, lesson: string, time: string) {
  await page.goto('/');
  await page.getByText(lesson, { exact: true }).first().click();
  // A few days ahead, so that no session is closed whatever the time of the test.
  await page.locator('.days label:not(.rest)').nth(3).click();
  await page.locator('.times label', { hasText: time }).click();
  await page.getByLabel('Name').fill('Ana Ficticia');
  await page.getByLabel('Email').fill('ana@example.com');
}
const bookButton = (page: Page) => page.getByRole('button', { name: 'Book lesson' });

test('book, reload and cancel', async ({ page }) => {
  await choose(page, 'First wave', '11:30');
  await bookButton(page).click();
  await expect(page.getByRole('heading', { name: 'Booked. See you on the beach' })).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'My bookings (1)' }).click();
  await page.getByRole('button', { name: 'Cancel booking' }).click();
  await expect(page.getByText('Cancelled')).toBeVisible();
});

test('two people want the last place', async ({ page, browser }) => {
  const other = await browser.newPage();
  await Promise.all([choose(page, 'Private', '13:00'), choose(other, 'Private', '13:00')]);

  await bookButton(page).click();
  await expect(page.getByRole('status')).toBeVisible();
  await bookButton(other).click();
  await expect(other.getByText('Choose a time with places left')).toBeVisible();
  // The page shows the new situation without a reload.
  await expect(other.locator('.times label', { hasText: '13:00' })).toContainText('Full');
  await other.close();
});

test('trying again after a lost answer books once', async ({ page }) => {
  await choose(page, 'First wave', '16:00');
  // The server receives the first request, but the answer never arrives.
  await page.route(
    '**/api/bookings',
    async (route) => {
      await route.fetch();
      await route.abort();
    },
    { times: 1 },
  );
  await bookButton(page).click();
  await expect(page.getByRole('alert')).toContainText('you won’t be booked twice');
  await bookButton(page).click();
  await expect(page.getByRole('status')).toBeVisible();
  const { rows } = await db.query('SELECT sum(taken)::int AS taken FROM sessions');
  expect(rows[0].taken).toBe(2);
});

test('the page fits the screen', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.times label').first()).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
