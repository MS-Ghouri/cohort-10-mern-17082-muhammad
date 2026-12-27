# Notesify

*your daily notes keeper*

Cohort 10 — MERN (NodeJS+ReactJS) assignment for Muhammad Shayan Ghouri

Notesify is a React and Express application written in TypeScript. This milestone supports account registration, login, session restoration, logout and a profile with the user's note count. The dashboard lists the signed-in user's notes in grid or list view, with the latest edits first. Open a note to read the full text. New accounts start with an empty dashboard. Use New note to create a plain-text note. Open a saved note to edit or permanently delete it. Failed saves keep your draft in the open editor. Leaving a changed draft prompts for confirmation.

## Run locally

Install Node.js 26.13.1, npm 11 and Docker with Compose v2 or later. Start Docker, then run these commands from the repository root. Windows PowerShell users can use `npm.cmd` in place of `npm`.

```sh
npm ci
npm run db:init
npm run db:up
npm run db:migrate
npm run dev
```

Open [Notesify](http://localhost:5173). Register a test account, open your profile and refresh. After logging out, visiting `/profile` should return you to login. Use the same hostname throughout the session. The frontend proxies `/api` to Express on port 5000.

- `db:init` creates a private `backend/.env` with separate MySQL credentials and a random signing key. Keep it out of Git. See [backend settings](backend/.env.example) and [frontend settings](frontend/.env.example).
- `db:up` starts MySQL 8.4 and waits for readiness. Development uses port 3307 and a persistent volume. Tests use port 3308, a separate account and temporary storage. Adjust the two ports in `backend/.env` if necessary.
- `db:migrate` applies pending Knex migrations for users, notes and sessions. Run it after pulling schema changes. Back up existing data before migration. MySQL DDL can commit independently and the initial down migrations drop tables.
- Stop the app with Ctrl+C and the databases with `npm run db:stop`. For the next run, start at `npm run db:up`. Keep the original database credentials with your local volume.

## Recovery

Before a migration, back up the database and stop other migration runners. MySQL DDL can commit before Knex records a migration. After interruption, keep the service offline and compare the actual tables with the migration files and Knex history. If they disagree, restore the verified pre-migration backup and rerun migrations. Preserve any later writes separately for reconciliation. Never mark an unverified migration complete.

If Knex still reports a locked migration table, first confirm that every migration runner has stopped and the schema matches the recorded history. Check `knex_migrations_lock` in the target database. Only for a confirmed stale lock, use Knex’s `migrate.forceFreeMigrationsLock()` on that same database, then rerun `npm run db:migrate`.

After a point-in-time restore, invalidate restored sessions before reopening traffic. Clear the restored sessions table, rotate the signing key across all instances and require fresh logins.

## API

See the [OpenAPI specification](docs/openapi.yaml) or [local Swagger UI](http://127.0.0.1:5000/api/docs/). Routes marked planned are not available yet.

| Method and path | Behavior |
| --- | --- |
| GET /api/live | Confirms that Express is running |
| GET /api/health | Checks the migrated tables and returns 503 if unavailable |
| POST /api/auth/register | Creates an account and the initial session |
| POST /api/auth/login | Checks credentials and sets the session cookie |
| GET /api/users/me | Returns the signed-in user's public details, note count and session expiry |
| GET /api/notes?page=1&limit=10 | Lists only your notes, with previews and pagination. Maximum 50 per page. |
| GET /api/notes/{id} | Reads your note. Missing or inaccessible notes return 404. |
| POST /api/notes | Creates a note with a trimmed title and optional text. Returns 201. |
| PUT /api/notes/{id} | Updates the supplied title or content of your note. |
| DELETE /api/notes/{id} | Permanently deletes your note. Returns 204. |
| POST /api/auth/logout | Revokes this session and clears its cookie |

Note writes require a trusted Origin, X-Notesify set to web, X-Notesify-Session set to the current profile sessionId and a JSON body. Supply an empty JSON object for deletion. Use a title of 1 to 255 characters and up to 1,000,000 characters of text. Creation and editing accept up to 6 MiB of JSON. Deletion accepts up to 1 KiB.

Account writes require a trusted browser Origin, the `X-Notesify` header set to `web`, and a JSON body up to 8 KiB. Send the displayed profile’s `sessionId` in the logout JSON body. This identifier alone cannot authenticate a request. Refresh on a 409 response. Registration and login share a limit of 10 requests per IP in 15 minutes. Sessions expire after 24 hours.

For deployment, configure HTTPS, `NODE_ENV=production`, the exact `CLIENT_ORIGIN`, a private 32-byte hex `JWT_SECRET` and a same-origin API proxy. Run one reverse proxy on loopback directly in front of Express. It must overwrite incoming forwarded headers, including `X-Forwarded-For` with the actual client IP (for nginx, `proxy_set_header X-Forwarded-For $remote_addr`). Restrict access to the backend port to the proxy. Production trusts only the first loopback hop. The local rate limiter uses process memory. Multiple instances require shared rate-limit storage and a verified proxy configuration.

## Verification

| Command | Checks |
| --- | --- |
| `npm test` | Database-independent backend and frontend tests |
| `npm run test:db` | Migrations, account flows, ownership and pagination on the isolated MySQL service |
| `npm run check` | ESLint, formatting, TypeScript, all tests with coverage, and both production builds |
| `npm run build` | Compiled backend and frontend assets |

Start the test service before running database tests or the full check. The GitHub Actions workflow provisions its own temporary MySQL service.
