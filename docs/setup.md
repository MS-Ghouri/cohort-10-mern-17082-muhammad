# Local setup — Phase 1 foundation

## Prerequisites

- Node.js26.13.1 (the tested version, recorded in .nvmrc) and npm11.20.0. The supported project range is Node26.13.1–26.x and npm11.x.
- Git. Python is needed only for the fork's internal upstream-submission audit.
- No database/Docker service is needed for Phase1. Phase2 adds MySQL and database readiness.

Run commands in the repository root, the folder containing package.json. On Windows PowerShell use npm.cmd if script execution policy prevents npm.ps1 from running. Do not change the machine-wide execution policy just to run npm.

## Install and configure

```sh
npm ci
```

The single root lockfile covers both workspaces. Direct dependencies are exact-pinned. npm's approved native install-script entries are recorded in package.json; do not approve all new scripts automatically when dependencies change.

Defaults work without environment files. To customize, copy backend/.env.example to backend/.env and frontend/.env.example to frontend/.env. PowerShell:

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

The API defaults to127.0.0.1:5000. The browser page is http://localhost:5173. CLIENT_ORIGIN must be an HTTP(S) origin without credentials, path, or trailing slash; API_PROXY_TARGET is the frontend server's API target, not a browser-exposed secret. Invalid API configuration fails at startup without printing its values.

## Develop

```sh
npm run dev
```

This runs both workspaces together. The frontend proxies /api to the API so browser calls use one origin. The page checks the actual /api/health response and provides loading/error/retry behavior. Close with Ctrl+C.

Individual terminals can instead use npm run dev:backend and npm run dev:frontend. Vite uses strict port5173 so it cannot silently move to another URL. If a port is occupied, stop the known conflicting process or deliberately change configuration; do not indiscriminately terminate processes.

## Verify and build

```sh
npm run check
npm audit
```

The check command runs lint, formatting, strict type checks, both test suites with coverage, and production builds. See [testing details](testing.md).

```sh
npm run build
npm run start --workspace backend
```

The built API runs from backend/dist/server.js. In a second terminal, npm run preview --workspace frontend serves the built frontend at http://localhost:4173 with the configured local API proxy. These are local validation commands, not a production hosting design.

## Current behavior and limits

- GET /api/health returns a success envelope with service=notes-api and status=ok. This is liveness, not a database-readiness claim.
- Unknown API routes return404, invalid JSON400, oversized JSON413, and unexpected failures a generic500; responses include X-Request-Id.
- The API applies security headers, a configured browser origin, a1MiB JSON transport limit, and safe structured request logs. CORS is a browser-origin control, not authentication or complete CSRF protection.
- SIGINT/SIGTERM close the HTTP server with a bounded drain; fatal process events request failure shutdown. server.ts is the process entry point; app.ts can be tested without opening a fixed port.
- Login, notes CRUD, persistence, TipTap, MySQL, and SonarQube are later phases. The page is clearly marked a development preview and does not pretend these features exist.

Before accepting1,000,000-character rich-text content in Phase5, deliberately reconcile the transport byte limit with Unicode/content-envelope size. The current1MiB foundation limit is not the final note-size contract.
