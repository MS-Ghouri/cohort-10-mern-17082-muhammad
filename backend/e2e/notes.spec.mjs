import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';
import { createConnection } from 'mysql2/promise';
import { parseEnv } from 'node:util';
import { existsSync, readFileSync } from 'node:fs';

const envFile = new URL('../.env', import.meta.url);
const settings = existsSync(envFile) ? parseEnv(readFileSync(envFile, 'utf8')) : {};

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

async function logout(page) {
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/login$/);
}

async function removeTestAccounts(emails) {
  const db = await createConnection({
    host: '127.0.0.1',
    database: 'notesify_test',
    user: 'notesify_test',
    password: process.env.TEST_DB_PASSWORD ?? settings.TEST_DB_PASSWORD,
    port: Number(process.env.TEST_DB_PORT ?? settings.TEST_DB_PORT ?? '3308'),
  });
  try {
    await db.execute('DELETE FROM users WHERE email IN (?,?)', emails);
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
  const button = (name) => page.getByRole('button', { name, exact: true });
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
    await page.getByRole('heading', { name: title, level: 3 }).click();
    await expect(page.locator('article strong')).toHaveText(content);
    await page.reload();
    await expect(page.locator('article strong')).toHaveText(content);
    const privateURL = page.url();
    const secondTab = await page.context().newPage();
    await secondTab.goto(privateURL);
    await expect(secondTab.locator('article strong')).toHaveText(content);
    await logout(page);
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
