# ADR-0002 — runnable TypeScript foundation

- Date:2026-12-21
- Status: implemented for review in Phase1.

## Decisions and reasons

| Decision | Why |
|---|---|
| One npm workspace with frontend/backend packages and one lockfile | One reproducible install and common check command, while keeping server/browser responsibilities separate |
| Node26 with tested patch recorded; TypeScript5.9.3 | Matches the installed LTS runtime; TS5.9 fits the supplied TypeScript5 design and verified ESLint/ts-jest peers, unlike blindly choosing the registry's latest TS7 |
| React18.3.1 + Vite8 | Keeps the document's React18 requirement while using a verified compatible build tool |
| Express5 with async handlers | Rejected returned promises reach central middleware natively; an additional async wrapper would duplicate that behavior |
| app.ts separate from server.ts | API tests construct the app without listening on a fixed process port; the entry point owns startup/signals |
| Zod configuration parsing | Fail clearly before listening when configuration is invalid, without exposing environment values |
| Pino structured logs and generated request IDs | Trace requests; avoid logging note bodies, query values, arbitrary headers, cookies, or passwords |
| Generic unexpected client errors and safe server stack frames | Keep response privacy while retaining request IDs, error type, and code-location evidence for diagnosis |
| Helmet/CORS/request body boundary | Establish baseline HTTP controls before auth/notes; CORS is not authorization/CSRF protection |
| Mocha/Chai/Sinon/Supertest + Jest/RTL | Follow the document's testing approach with meaningful request and UI behaviors; c8 provides TypeScript-aware LCOV for the backend |
| Type/lint/format/test/build CI from the first runnable phase | Detect regressions in every feature PR before promotion |
| Explicit patched test-tool transitive overrides | Resolve the actual advisory findings, then validate compatibility with a clean install and both test suites |

## References checked

- [Node releases](https://nodejs.org/en/about/previous-releases)
- [Vite runtime prerequisites](https://vite.dev/guide/)
- [Express5 error handling](https://expressjs.com/en/5x/guide/error-handling/)
- npm package version, engine, and peer metadata inspected during installation; exact resolved tree is in package-lock.json.

## Boundaries

Phase1 implements a real API liveness check and frontend connection screen, not fake authentication/CRUD. MySQL readiness and route/controller/service/repository feature layers are introduced as those features arrive; empty placeholder layers add no value. Phase1's transport size limit must be reconciled with the later character-based note limit.

The fork retains internal agent/implementation records. Only approved application/config/test/setup content will be copied to a clean upstream submission branch.
