# First-release requirements

Source: [architecture reference](reference/Notes-App-Architecture.pdf). These IDs support task/PR/test traceability. The user also supplied the assignment brief in chat. The separate profile screen is optional there and remains planned. Logout is required.

| ID | Acceptance criteria | Phase |
|---|---|---|
| WF-001 | Fork/original relationship verified; origin/upstream configured; default local pushes target fork | 0 |
| WF-002 | develop/test/staging and focused work branches exist with correct tracking | 0 |
| WF-003 | Requirements, roadmap, tracker, and implementation log maintained in repository | 0 |
| WF-004 | Contribution rules, PR template, agent guidance, review rules, and safe file conventions present | 0 |
| WF-005 | Architecture/UI references distinguished from production implementation | 0 |
| WF-006 | Phase 0 work published to fork on a dedicated branch with review PR | 0 |
| WF-007 | Shared branches require PRs and block force-push/deletion; exact enforcement verified; future required CI checks tracked under QA-002 | 0 |
| APP-001 | Strict TypeScript frontend/backend with documented runtime/install/start/build commands and lockfiles | 1 |
| OPS-001 | Pino structured logs, request IDs, appropriate levels, redaction, central errors, generic 500s, graceful shutdown | 1,7 |
| DATA-001 | MySQL 8 users/notes schema, unique email, ownership FK/cascade, timestamps/indexes, migrations, pool, readiness | 2 |
| API-001 | Typed request/response contracts, Zod validation, consistent envelopes, UTC timestamps, OpenAPI | 2–6 |
| AUTH-001 | Register name 2–100, valid normalized email <=255, password min 8 with letter/number; max 72 UTF-8 bytes for bcrypt; duplicate handling; hash never returned | 3 |
| AUTH-002 | Login with generic invalid-credential error; cookie JWT lifetime one day; httpOnly/SameSite; production Secure; rate limit | 3 |
| AUTH-003 | Logout clears session/client data; protected routes/endpoints; session restoration and expiry behavior | 3 |
| PROFILE-001 | Current user's name/email/member-since/note count and logout shown without sensitive fields | 3 |
| NOTE-001 | List only owned notes newest-updated first, safe preview/timestamps, pagination default10/max50 | 4 |
| NOTE-002 | Read owned note; inaccessible/other-user note returns404 | 4 |
| NOTE-003 | Create title trimmed1–255; content optional; server content limit1,000,000 characters | 5 |
| NOTE-004 | Update owned note/title/content and timestamp; content persists after refresh | 5 |
| NOTE-005 | Confirm permanent deletion; delete owned note;204 response; correct list refresh | 5 |
| EDIT-001 | Save/cancel; title validation; unsaved-change warning; failed saves retain draft; no false success | 5 |
| EDIT-002 | TipTap bold/italic/underline/H1–H3/bullets/numbered lists/links/quote/code round-trip | 6 |
| SEC-001 | Verified user identity scopes every note query; parameterized SQL; cross-user read/update/delete tests | 3–7 |
| SEC-002 | Server HTML allow-list; safe rendering/previews; only http/https/mailto links | 5–7 |
| SEC-003 | CSRF decision/enforcement for cookie flow; origin restrictions; headers; size/rate limits; safe secrets/logs | 1–7 |
| UI-001 | Login/signup/dashboard/editor/profile/404 with responsive keyboard-usable interface | 3–6 |
| UI-002 | Loading/empty/error/retry/validation/submission states, including expired sessions and inaccessible notes | 3–7 |
| QA-001 | Backend Mocha/Chai/Sinon/Supertest and frontend Jest/RTL; meaningful unit/integration/UI evidence; isolated test DB | 1–7 |
| QA-002 | CI installs reproducibly and checks lint/type/tests/build; required status checks enforced once available | 1–7 |
| QA-003 | SonarQube analysis and documented gate: >=80% new-code coverage, <3% duplication, documented quality/security expectations | 7 |
| DOC-001 | README/setup/env/migrations/API/test/analysis/demo docs, short learning/decision records, no real secrets/data | 0–8 |
| REL-001 | Candidate verification, source/tag/changelog, promotions, upstream main PR; record acceptance separately from submission | 8 |
| REL-002 | Clean submission branch from upstream/main contains only approved delivery files/history; excludes agent guidance, internal records, prototype/reference copies, and unnecessary files | 0,8 |

## Branding

- **BRAND-001:** application name **Notesify**, slogan exactly **your daily notes keeper**; use consistently on the live screen, page metadata, editable prototype, and active project documentation.

## Scope boundaries

Required routes: `/login`, `/signup`, `/dashboard`, `/notes/new`, `/notes/:id`, `/profile`, and unknown-route404. Required APIs: auth register/login/logout, users/me, notes list/read/create/update/delete, and health/readiness.

MySQL takes precedence over an assumption that the repository's “MERN” title implies MongoDB. Core release uses confirmed permanent deletion rather than Trash.

Optional: search/date filtering, JSON import/export (planned import max2MB), authenticated per-user real-time updates. Prototype extras needing separate schema/API decisions: collections, colors, favorites, pins, archive, Trash. No native mobile app, shared-note collaboration, attachments, or mandatory cloud hosting in the documented core scope.

Runtime versions, CI behavior, and browser compatibility are verified at implementation time. These acceptance criteria are a baseline, not proof of completed behavior.
