# Run Notesify locally

Use the repository root in VS Code. Install Node 26.13.1, npm 11 and Docker Desktop with Linux containers. Start Docker Desktop first. Windows PowerShell can use npm.cmd for each npm command.

## First run

```sh
npm ci
npm run db:init
npm run db:up
npm run db:migrate
npm run dev
```

- The install uses the root lockfile for both workspaces. Keep native install-script approvals narrowly scoped.
- The init script generates two independent passwords and a signing key in backend/.env. Run it again if an older checkout lacks a signing key. It repairs missing, empty or invalid signing keys while preserving valid keys and database settings. Compare keys with backend/.env.example if you previously created the file by hand. Fill empty values before starting the server. Keep the real file private and backed up. Do not regenerate passwords for an existing data volume.
- Compose reads backend/.env through the npm scripts. The initial image download and creation of the data directory can take a few minutes. Wait until both services report healthy before migrating.
- Knex runs the ordered TypeScript migrations in backend/database/migrations. Run the same migration command after pulling new schema changes. Applied files are tracked in knex_migrations. Application queries use mysql2 with placeholders.
- The browser at http://localhost:5173 uses the Vite proxy to reach the API on 127.0.0.1 port 5000. Use npm run dev:backend and npm run dev:frontend for separate terminals. Stop the app with Ctrl+C.

## Next run

```sh
npm run db:up
npm run db:migrate
npm run dev
```

Stop the containers with `npm run db:stop`. The development volume persists. The test database uses temporary storage and resets on stop. Do not remove the development volume to resolve an authentication or migration error.

## Configuration

| Setting | Purpose |
|---|---|
| JWT_SECRET | 64 hexadecimal digits from 32 random bytes. Keep this server-only and use a separate managed secret in production |
| DB_HOST, DB_PORT | Development MySQL at 127.0.0.1 port 3307 |
| DB_NAME, DB_USER | Both default to notesify for local Compose |
| DB_PASSWORD | Local database password. MySQL creates the account on first initialization |
| TEST_DB_PORT, TEST_DB_PASSWORD | Loopback-only test service on port 3308. Tests always use the notesify_test database and account |
| PORT, CLIENT_ORIGIN | API port and exact browser origin including the scheme, without a trailing slash |
| LOG_LEVEL, NODE_ENV | Logging detail and runtime mode |
| API_PROXY_TARGET | Optional Vite setting in frontend/.env. See frontend/.env.example |

Use MySQL 8.4 with UTC server time. Keep the database ports distinct. If a port is occupied, choose a free port in backend/.env before starting Compose. For an existing volume, changing the password in a file will not change the MySQL account. Restore the matching local credentials or arrange an explicit password rotation.

## Verify the service

- http://127.0.0.1:5000/api/live should return 200 if Express can respond.
- http://127.0.0.1:5000/api/health checks the users, notes and sessions tables. Expect 200 with data.db equal to up. A 503 means you should check Docker status, credentials and migrations. The browser requires readiness before checking the current session.
- http://127.0.0.1:5000/api/docs/ opens local Swagger UI. The machine-readable contract is at /api/openapi.json. Documentation routes are disabled in production.
- A malformed JSON body returns 400, an unknown route 404, and oversized JSON 413. The current 1 MiB transport limit must be revisited for note submission before accepting a million Unicode characters. The API generates an X-Request-Id header and omits private payloads from request logs.

## Accounts

Run db:init and db:migrate before restarting the API after a checkout change. Visit /signup with fictional local details. Registration creates the user and first session in one transaction. Login and registration take you to /dashboard. Open /profile for your name, email, join date and note count. Log out to revoke only the current session. Use the same hostname throughout a browser session.

- Cookies use HttpOnly and SameSite=Lax with a one-day expiry. Set NODE_ENV=production and serve behind HTTPS with CLIENT_ORIGIN set to the exact frontend origin. Use one same-origin loopback /api reverse proxy. Production trusts only the first loopback hop. Restrict backend access to that proxy and have it replace X-Forwarded-For with the client address. Development additionally accepts the documented Vite loopback origins.
- Authentication POST requests require a trusted Origin, X-Notesify set to web, and JSON within 8 KiB. Include the displayed profile’s sessionId in the JSON body on logout. A 409 means the cookie has changed. Refresh to confirm the active account. The local Swagger page is read-only for writes.
- Registration and login share a limit of 10 requests per IP per 15 minutes in one Node process. Before deploying multiple instances, configure a shared limiter store and verified proxy address handling. Expired sessions are rejected immediately and cleaned in batches on new logins.
- Phase 3 adds the sessions table with a foreign key to users. Removing that table invalidates sessions and breaks readiness. Back up data and deploy a compatible backend before any rollback.

## Note editor and demo

After migration 004, the database stores each note’s format. Earlier notes stay plain text, including any angle brackets. From the dashboard, open New note, enter a title and format a few paragraphs. Save, refresh, reopen the note, then edit it or confirm permanent deletion. The dashboard shows a plain preview and the newest edits first. Leaving a changed draft asks for confirmation. Drafts stay in memory until the editor closes or the session ends.

The API accepts text or sanitized HTML and limits content to 1,000,000 characters including markup. Changing format requires a content value. For note writes send an allowed Origin, X-Notesify set to web, X-Notesify-Session from the current profile and a JSON body. Use an empty object for DELETE. The browser application supplies these values automatically.

## Checks and recovery

Run `npm test` for the database-independent suites. Run `npm run test:db` to verify MySQL or `npm run check` for all tests, coverage and builds. See [testing](testing.md). After building, `npm run start -w backend` starts the compiled API. Use `npm run preview -w frontend` in a second terminal for the local preview on port 4173.

MySQL DDL can commit independently. Before migrating a database that contains valuable data, take a verified backup. On partial failure, inspect the migration history and actual schema, repair the specific mismatch, then retry. Use a forward migration or restore the backup for recovery. If a migration lock remains after interruption, verify that no migration runner is active and reconcile the schema and history before using Knex migrate.forceFreeMigrationsLock() against the confirmed database. Retry migrations only after verification. The initial down migrations drop tables and are destructive. A Git revert alone cannot restore rows. Before serving traffic after a point-in-time restore, invalidate restored sessions and rotate the signing key on all instances.

## Upgrading to 1.0.0

Back up existing data before running `npm run db:migrate`. Migration 007 adds revisions and fills the search text for older rich notes. If another tab saves a newer revision, the editor shows a conflict. Copy any unsaved text before reloading and comparing changes.

## Organize your notes

Run `npm run db:migrate` before deploying the new API. Migration 005 preserves existing text and HTML and adds organization fields. Migration 006 creates private collections. Back up MySQL first. Rolling these migrations back drops organization metadata and checklist items.

Use the sidebar to create a collection, then choose New note. Select a type and color, pin or star the note, and save. For an idea, journal or meeting use the insert button to append a starter template without replacing existing writing. A checklist supports up to 100 items of 300 characters each. Check items in the reader for immediate saving, or in the editor when saving the whole draft.

Search with / or the search field. Filter by collection and type. Sorting applies within pinned and unpinned groups. The profile count reflects active notes. Archive and Trash preserve notes and their flags. Restore returns a note to active notes. Opening a note and confirming Delete permanently removes it, including its checklist. There is no automatic purge.
