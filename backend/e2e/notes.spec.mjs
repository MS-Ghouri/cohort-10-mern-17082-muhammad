// @ts-check
/** @typedef {import('@playwright/test').Page} Page */
import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';
import { createConnection } from 'mysql2/promise';
import { parseEnv } from 'node:util';
import { existsSync, readFileSync } from 'node:fs';

const envFile = new URL('../.env', import.meta.url);
const settings = existsSync(envFile) ? parseEnv(readFileSync(envFile, 'utf8')) : {};

/**
 * @param {Page} page
 * @param {string} email
 * @param {string} password
 * @param {boolean} signup
 */
async function account(page, email, password, signup) {
  await page.goto(signup ? '/signup' : '/login');
  if (signup) await page.locator('#name').fill('River Lee');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await page
    .getByRole('button', { name: signup ? 'Create account' : 'Log in', exact: true })
    .click();
  await expect(page.getByRole('heading', { name: 'My notes' })).toBeVisible();
}

/** @param {Page} page */
async function logout(page) {
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/login$/);
}

/** @param {string[]} emails */
async function removeTestAccounts(emails) {
  const db = await createConnection({
    host: '127.0.0.1',
    database: 'notesify_test',
    user: 'notesify_test',
    password: process.env.TEST_DB_PASSWORD ?? settings.TEST_DB_PASSWORD,
    port: Number(process.env.TEST_DB_PORT ?? settings.TEST_DB_PORT ?? '3308'),
  });
  try {
    for (const email of emails) await db.execute('DELETE FROM users WHERE email=?', [email]);
  } finally {
    await db.end();
  }
}

test('only the owner can reopen, edit and delete a formatted note', async ({ page }) => {
  const owner = randomUUID() + '@example.org';
  const other = randomUUID() + '@example.org';
  const password = 'Notes9-' + randomUUID();
  const title = 'Morning checklist';
  const content = 'Pack a sketchbook';
  const button = (/** @type {string} */ name) => page.getByRole('button', { name, exact: true });
  try {
    await account(page, owner, password, true);
    await page.getByRole('link', { name: 'New note' }).click();
    await page.getByLabel('Note title').fill(title);
    const editor = page.getByRole('textbox', { name: 'Note content' });
    await editor.click();
    await button('Bold').click();
    await page.keyboard.type(content);
    await expect(editor.locator('strong')).toHaveText(content);
    // A failed request should leave the formatted draft in memory for a retry.
    await page.route('**/api/notes', (route) => route.fulfill({ status: 503 }), { times: 1 });
    await button('Save note').click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(editor.locator('strong')).toHaveText(content);
    await button('Save note').click();
    const saved = page.getByText('Note saved', { exact: true });
    await expect(saved).toBeVisible();
    await expect(saved).toBeHidden({ timeout: 7000 });
    await page.reload();
    await expect(page.getByRole('heading', { name: 'My notes' })).toBeVisible();
    await expect(saved).toHaveCount(0);
    await page.getByRole('heading', { name: title, level: 3 }).click();
    await expect(page.locator('article strong')).toHaveText(content);
    await page.reload();
    await expect(page.locator('article strong')).toHaveText(content);
    const privateURL = page.url();
    const secondTab = await page.context().newPage();
    await secondTab.goto(privateURL);
    await expect(secondTab.locator('article strong')).toHaveText(content);
    // The server has revoked access, but the browser receives no usable reply.
    await page.route(
      '**/api/auth/logout',
      async (route) => {
        await route.fetch();
        await route.abort();
      },
      { times: 1 },
    );
    await logout(page);
    await expect(page.getByRole('alert')).toContainText('Couldn’t log out');
    await expect(secondTab).toHaveURL(/\/login$/);
    await expect(secondTab.getByText(content)).toHaveCount(0);
    await secondTab.close();
    await account(page, other, password, true);
    await expect(page.getByText('No notes yet')).toBeVisible();
    await page.goto(privateURL);
    await expect(page.getByText('Note not found')).toBeVisible();
    await expect(page.getByText(content)).toHaveCount(0);
    await logout(page);

    await page.setViewportSize({ width: 320, height: 750 });
    await account(page, owner, password, false);
    await page.getByRole('heading', { name: title, level: 3 }).click();
    await page.getByRole('link', { name: 'Edit', exact: true }).click();
    await expect(editor.locator('strong')).toHaveText(content);
    await page.getByLabel('Note title').fill('A longer title that wraps on a small phone');
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await button('Save note').click();
    await page
      .getByRole('heading', { name: 'A longer title that wraps on a small phone', level: 3 })
      .click();
    await expect(page.locator('article strong')).toHaveText(content);
    await button('Delete').click();
    await button('Cancel').click();
    await expect(page.locator('article strong')).toHaveText(content);
    await button('Delete').click();
    await button('Delete note').click();
    await expect(page.getByText('No notes yet')).toBeVisible();
    await page.reload();
    await expect(page.getByText('No notes yet')).toBeVisible();
    await logout(page);
    await page.goto(privateURL);
    await expect(page).toHaveURL(/\/login$/);
  } finally {
    await removeTestAccounts([owner, other]);
  }
});
test('organizes different note types and restores a private checklist on mobile', async ({
  page,
}) => {
  const owner = randomUUID() + '@example.org';
  const password = 'Notes9-' + randomUUID();
  const button = (/** @type {string} */ name) => page.getByRole('button', { name, exact: true });
  const heading = (/** @type {string} */ name) => page.getByRole('heading', { name, exact: true });
  const choose = (/** @type {string} */ label, /** @type {string} */ value) =>
    page.getByLabel(label, { exact: true }).selectOption(value);
  const item = (/** @type {string} */ title) =>
    page.locator('.tile').filter({ has: heading(title) });
  const fits = async () =>
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  try {
    await account(page, owner, password, true);
    await button('New collection').click();
    await page.getByLabel('Collection name').fill('Studio');
    await button('Save collection').click();
    await expect(heading('Studio')).toBeVisible();
    await page.getByRole('link', { name: 'New note' }).click();
    await expect(page.getByLabel('Collection', { exact: true })).toHaveValue('Studio');
    await choose('Note type', 'checklist');
    await button('sage').click();
    await button('Pin note').click();
    await button('Favorite').click();
    await page.getByLabel('Note title').fill('The Sunday reset');
    await page.getByLabel('Item 1', { exact: true }).fill('Pick up wildflowers');
    await button('Add item').click();
    await page.getByLabel('Item 2', { exact: true }).fill('Plan three simple meals');
    await page.getByLabel('Complete item 1').check();
    await button('Save note').click();
    await expect(heading('Pinned notes')).toBeVisible();
    await page.reload();
    const title = 'The Sunday reset';
    await expect(item(title)).toHaveClass(/tone-sage/);
    await expect(item(title)).toContainText('1 of 2 complete');
    /** @type {[string, string, string, string, string][]} */
    const templates = [
      ['idea', 'sand', 'Ideas', 'A small reading corner', 'Why it matters'],
      ['journal', 'clay', 'Personal', 'A quiet morning', 'Today I noticed'],
      ['meeting', 'ivory', 'Work', 'Product team catch-up', 'Decisions'],
    ];
    for (const [kind, color, category, name, check] of templates) {
      await page.getByRole('link', { name: 'New note' }).click();
      await page.getByLabel('Note title').fill(name);
      await choose('Note type', kind);
      await choose('Collection', category);
      await button(color).click();
      if (kind === 'journal') await page.clock.setFixedTime(new Date('2025-01-04T12:00:00'));
      await button('Insert ' + kind + ' template').click();
      if (kind === 'journal') {
        await expect(heading('January 4, 2025')).toBeVisible();
        await page.clock.setFixedTime(new Date());
      }
      await expect(heading(check)).toBeVisible();
      await button('Save note').click();
      await expect(heading(name)).toBeVisible();
    }
    await fits();
    if (process.env.NOTESIFY_PREVIEW)
      await page.screenshot({ path: 'test-results/desktop75.png', fullPage: true });
    await page.keyboard.press('/');
    await expect(page.getByRole('searchbox')).toBeFocused();
    await page.getByRole('searchbox').fill('wildflowers');
    await expect(page.locator('.tile')).toHaveCount(1);
    await expect(heading(title)).toBeVisible();
    await page.getByRole('button', { name: /Favorites/ }).click();
    await expect(heading('Favorites')).toBeVisible();
    await item(title).getByRole('button', { name: 'Archive note' }).click();
    await expect(heading('No matching notes')).toBeVisible();
    await page.getByRole('button', { name: /Archive/ }).click();
    await item(title).getByRole('button', { name: 'Unarchive' }).click();
    await expect(heading('No matching notes')).toBeVisible();
    await page.setViewportSize({ width: 320, height: 780 });
    async function go(/** @type {string | RegExp} */ label) {
      await button('Open sidebar').click();
      await page.getByRole('dialog').getByRole('button', { name: label }).click();
    }
    await go(/All notes/);
    await expect(heading(title)).toBeVisible();
    await fits();
    if (process.env.NOTESIFY_PREVIEW)
      await page.screenshot({ path: 'test-results/mobile75.png', fullPage: true });
    await heading(title).click();
    const stale = await page.context().newPage();
    await stale.goto(page.url());
    const oldBox = stale.getByRole('checkbox', { name: 'Plan three simple meals' });
    await expect(oldBox).not.toBeChecked();
    await page.getByRole('checkbox', { name: 'Plan three simple meals' }).check();
    await expect(page.getByText('2 of 2 complete')).toBeVisible();
    await expect(page.getByRole('checkbox', { name: 'Plan three simple meals' })).toBeEnabled();
    await oldBox.click();
    await expect(stale.getByRole('alert')).toContainText('changed in another tab');
    await stale.close();
    await page.reload();
    await expect(page.getByText('2 of 2 complete')).toBeVisible();
    await fits();
    await page.getByRole('link', { name: 'Edit' }).click();
    await expect(page.getByLabel('Complete item 2')).toBeChecked();
    await fits();
    if (process.env.NOTESIFY_PREVIEW)
      await page.screenshot({ path: 'test-results/editor75.png', fullPage: true });
    await page.getByRole('link', { name: 'Cancel', exact: true }).click();
    await item(title).getByRole('button', { name: 'Move to Trash' }).click();
    await expect(heading(title)).toHaveCount(0);
    await go(/Trash/);
    await button('Restore').click();
    await expect(heading('No matching notes')).toBeVisible();
    await go('Studio');
    await expect(heading(title)).toBeVisible();
  } finally {
    await removeTestAccounts([owner]);
  }
});

test('uses the keyboard for account validation, navigation and recovery on narrow screens', async ({
  page,
}) => {
  const owner = randomUUID() + '@example.org';
  const password = 'Notes9-' + randomUUID();
  await page.setViewportSize({ width: 320, height: 780 });
  try {
    await page.goto('/signup');
    await page.getByRole('button', { name: 'Create account', exact: true }).press('Enter');
    await expect(page.locator('#name')).toBeFocused();
    await page.keyboard.type('River Lee');
    await page.keyboard.press('Tab');
    await expect(page.locator('#email')).toBeFocused();
    await page.keyboard.type(owner);
    await page.keyboard.press('Tab');
    await page.keyboard.type(password);
    await page.keyboard.press('Enter');
    const drawer = page.getByRole('button', { name: 'Open sidebar' });
    await drawer.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(drawer).toBeFocused();
    await page.getByRole('link', { name: 'New note' }).press('Enter');
    await page.getByRole('button', { name: 'Save note' }).press('Enter');
    await expect(page.getByLabel('Note title')).toBeFocused();
    await page.getByRole('link', { name: 'Cancel', exact: true }).press('Enter');
    await page.getByRole('link', { name: 'My profile' }).press('Enter');
    await expect(page.getByText(owner)).toBeVisible();
    await page.goto('/unknown-page');
    await page.getByRole('link', { name: 'Back to Notesify' }).press('Enter');
    await expect(page).toHaveURL(/dashboard$/);
    await page.getByRole('button', { name: 'Log out' }).press('Enter');
    await expect(page.locator('#email')).toBeVisible();
    await page.locator('#email').fill(owner);
    await page.keyboard.press('Tab');
    await page.keyboard.type(password);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/dashboard$/);
  } finally {
    await removeTestAccounts([owner]);
  }
});

test('protects a newer note and an unsaved draft across tabs', async ({ page }) => {
  const email = randomUUID() + '@example.org';
  try {
    await account(page, email, 'Notes9-' + randomUUID(), true);
    await page.getByRole('link', { name: 'New note' }).click();
    await page.getByLabel('Note title').fill('Original');
    await page.getByRole('button', { name: 'Save note' }).click();
    await page.getByRole('heading', { name: 'Original', level: 3 }).click();
    await expect(page.getByRole('heading', { name: 'Original' })).toBeVisible();
    const sibling = await page.context().newPage();
    await sibling.goto(page.url());
    await sibling.getByRole('link', { name: 'Edit', exact: true }).click();
    await sibling.getByLabel('Note title').fill('Saved in another tab');
    await sibling.getByRole('button', { name: 'Save note' }).click();
    await expect(sibling.getByText('Note saved', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await page.getByRole('button', { name: 'Delete note' }).click();
    await expect(page.getByRole('alert')).toContainText('check the latest version');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Saved in another tab' })).toBeVisible();
    await sibling.getByRole('link', { name: 'New note' }).click();
    await sibling.getByLabel('Note title').fill('My unsaved draft');
    await page.route('**/api/auth/logout', (route) => route.abort(), { times: 1 });
    const verification = page.waitForResponse(
      (response) => response.url().endsWith('/api/users/me') && response.status() === 200,
    );
    await logout(page);
    await verification;
    await sibling.bringToFront();
    await expect(sibling.getByLabel('Note title')).toHaveValue('My unsaved draft');
    await sibling.getByRole('button', { name: 'Save note' }).click();
    await expect(
      sibling.getByRole('heading', { name: 'My unsaved draft', level: 3 }),
    ).toBeVisible();
    await sibling.close();
  } catch (cause) {
    throw new Error('Two-tab recovery failed during the delete or logout scenario', { cause });
  } finally {
    await removeTestAccounts([email]);
  }
});
