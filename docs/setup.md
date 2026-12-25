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
- The init script generates two independent passwords and writes backend/.env only when absent. An existing file is preserved. Compare its keys with backend/.env.example and fill in both passwords if needed. Keep the real file private and backed up. Do not regenerate passwords for an existing data volume.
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
- http://127.0.0.1:5000/api/health checks both migrated tables. Expect 200 with data.db equal to up. A 503 means you should check Docker status, credentials and migrations. The preview needs a successful readiness response.
- http://127.0.0.1:5000/api/docs/ opens local Swagger UI. The machine-readable contract is at /api/openapi.json. Documentation routes are disabled in production. Operations marked planned have no HTTP handlers yet.
- A malformed JSON body returns 400, an unknown route 404, and oversized JSON 413. The current 1 MiB transport limit must be revisited for note submission before accepting a million Unicode characters. The API generates an X-Request-Id header and omits private payloads from request logs.

## Checks and recovery

Run `npm test` for the database-independent suites. Run `npm run test:db` to verify MySQL or `npm run check` for all tests, coverage and builds. See [testing](testing.md). After building, `npm run start -w backend` starts the compiled API. Use `npm run preview -w frontend` in a second terminal for the local preview on port 4173.

MySQL DDL can commit independently. Before migrating a database that contains valuable data, take a verified backup. On partial failure, inspect the migration history and actual schema, repair the specific mismatch, then retry. Use a forward migration or restore the backup for recovery. The initial down migrations drop tables and are destructive. A Git revert alone cannot restore rows.
