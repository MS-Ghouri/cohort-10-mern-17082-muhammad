# Notesify

*your daily notes keeper*

**Version 1.0.2** · Cohort 10 project by Muhammad Shayan Ghouri

Notesify is a private notes workspace built with React, Express, TypeScript and MySQL. Sign in to capture an idea, keep a journal or turn a list into a checklist. Each account has its own notes, collections and profile.

## What you can do

- Choose Text, Checklist, Idea, Journal or Meeting. Add formatting, insert an optional template or check off items directly in the reader.
- Organize notes with collections, colors, pins and favorites. Search and filter before pagination, sort by title or last update, and switch between grid and list views.
- Archive a note or move it to Trash to keep it recoverable. Restore returns it to active notes. Confirming Delete in the reader permanently removes the note. A short “Note saved” message confirms successful saves. Failed saves keep the editor open with your draft.

## Run locally

If you already have notes, back up MySQL before migrating and keep the credentials associated with your existing volume.

Install Node.js 26.13.1, npm 11 and Docker with Compose v2 or later. Start Docker, then run these commands from the repository root. Windows PowerShell users can use `npm.cmd` in place of `npm`.

```sh
npm ci
npm run db:init
npm run db:up
npm run db:migrate
npm run dev
```

Open [Notesify](http://localhost:5173) and create a test account. Choose **New note**, select **Checklist**, enter a title and add two items. Save it, check one item and refresh. The checkmark should persist. Sign out and visit `/profile` to confirm you return to login.

Use the same hostname throughout the session. The frontend proxies `/api` to Express on port 5000.

- `db:init` creates a private `backend/.env` with separate MySQL credentials and a random signing key. Keep it out of Git. See [backend settings](backend/.env.example) and [frontend settings](frontend/.env.example).
- `db:up` starts MySQL 8.4 and waits for readiness. Development uses port 3307 and a persistent volume. Tests use port 3308, a separate account and temporary storage. Adjust the two ports in `backend/.env` if necessary.
- `db:migrate` applies pending Knex migrations for users, notes, sessions and collections. Migrations 004–006 preserve existing note text and add format, organization and checklist fields. Rolling back these columns loses the extra data. Migration 007 adds an edit revision and searchable text for existing rich notes. Run migrations before starting the updated application. Back up existing data before migration. MySQL DDL can commit independently and the initial down migrations drop tables.
- Stop the app with Ctrl+C and the databases with `npm run db:stop`. For the next run, start at `npm run db:up`. Keep the original database credentials with your local volume.

## Recovery

Before a migration, back up the database and stop other migration runners. MySQL DDL can commit before Knex records a migration. After interruption, keep the service offline and compare the actual tables with the migration files and Knex history. If they disagree, restore the verified pre-migration backup and rerun migrations. Preserve any later writes separately for reconciliation. Never mark an unverified migration complete.

If Knex still reports a locked migration table, first confirm that every migration runner has stopped and the schema matches the recorded history. Check `knex_migrations_lock` in the target database. Only for a confirmed stale lock, use Knex’s `migrate.forceFreeMigrationsLock()` on that same database, then rerun `npm run db:migrate`.

After a point-in-time restore, invalidate restored sessions before reopening traffic. Clear the restored sessions table, rotate the signing key across all instances and require fresh logins.

## API

See the [OpenAPI specification](docs/openapi.yaml) or [local Swagger UI](http://127.0.0.1:5000/api/docs/). See the [verification guide](docs/testing.md) for browser tests and local SonarQube analysis.

| Method and path | Behavior |
| --- | --- |
| GET /api/live | Confirms that Express is running |
| GET /api/health | Checks the migrated tables and returns 503 if unavailable |
| POST /api/auth/register | Creates an account and the initial session |
| POST /api/auth/login | Checks credentials and sets the session cookie |
| GET /api/users/me | Returns the signed-in user's public details, collections, active note count and session expiry |
| GET /api/notes?page=1&limit=10 | Lists only your notes, with previews and pagination. Maximum 50 per page. |
| GET /api/notes/{id} | Reads your note. Missing or inaccessible notes return 404. |
| POST /api/notes/collections | Creates a private collection. Returns 204. |
| POST /api/notes | Creates a plain or sanitized rich-text note. Returns 201. |
| PUT /api/notes/{id} | Updates supplied note fields, including checklist items or state. |
| DELETE /api/notes/{id} | Permanently deletes your note. Returns 204. |
| POST /api/auth/logout | Revokes this session and clears its cookie |

Note writes require a trusted Origin, X-Notesify set to web, X-Notesify-Session set to the current profile sessionId and a JSON body. For permanent deletion, send the revision shown in the reader as `{"expectedRevision": 3}`. Replace 3 with the actual revision. A missing revision returns 400. If the note changed, reload and review it before confirming deletion again. Use a title of 1 to 255 characters and up to 1,000,000 characters including serialized markup. Creation and editing accept up to 12 MiB of JSON. Deletion accepts up to 1 KiB. Send the latest note revision as `expectedRevision` on edits to detect conflicts. A 409 means another edit won. Copy any unsaved work, reload and compare before saving again.

Account writes require a trusted browser Origin, the `X-Notesify` header set to `web`, and a JSON body up to 8 KiB. Send the displayed profile’s `sessionId` in the logout JSON body. This identifier alone cannot authenticate a request. Refresh on a 409 response. Registration and login share a limit of 10 requests per IP in 15 minutes. Sessions expire after 24 hours.

For deployment, configure HTTPS, `NODE_ENV=production`, the exact `CLIENT_ORIGIN`, a private 32-byte hex `JWT_SECRET` and a same-origin API proxy. Run one reverse proxy on loopback directly in front of Express. It must overwrite incoming forwarded headers, including `X-Forwarded-For` with the actual client IP (for nginx, `proxy_set_header X-Forwarded-For $remote_addr`). Restrict access to the backend port to the proxy. Production trusts only the first loopback hop. The local rate limiter uses process memory. Multiple instances require shared rate-limit storage and a verified proxy configuration.

## Verification

With both MySQL services running, use `npm run check` and then `npm run test:e2e`. For the first browser run, install Chromium with `npx playwright install chromium --only-shell`. See the [testing guide](docs/testing.md) for the Chrome alternative and SonarQube setup.

| Command | Checks |
| --- | --- |
| `npm test` | Database-independent backend and frontend tests |
| `npm run test:db` | Migrations, account flows, ownership and pagination on the isolated MySQL service |
| `npm run check` | ESLint, formatting, TypeScript, unit and integration tests with coverage, and both production builds |
| `npm run test:e2e` | After building, run four browser journeys with Chromium or Chrome installed |
| `npm run benchmark` | Time authenticated list and read requests on the isolated test database |
| `npm run sonar` | Send coverage and code to a configured local SonarQube server |
| `npm run build` | Compiled backend and frontend assets |

GitHub Actions provisions a temporary MySQL service for automated checks.
