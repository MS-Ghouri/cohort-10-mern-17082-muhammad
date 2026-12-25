# Implementation log

This is the chronological record of work in this repository. **Update this file in every implementation PR**, including fixes, tooling, tests, migrations, and documentation changes. Link a detailed record when needed. Do not copy secrets, real credentials, or private note content into evidence.

Each entry records: ID/date, phase/task IDs, branch, change and purpose, validation performed, limitations, and next step. Commit hashes and PR links can be added in a later entry; do not invent a hash for the commit containing its own record. A merged PR and a release are separate statuses.

## IMP-0001 — 2026-12-21 — Phase 0 workflow foundation

- **Tasks:** WF-001 through WF-006; WF-007 tracks server-side protections.
- **Branch:** `chore/phase-00-project-workflow`.
- **Baseline:** `8a0cc758a77b7a93b672c3bad1433ac639f5fc3f`; repository previously contained README and CodeRabbit configuration only.
- **Implemented:** verified origin/upstream relationship; added local upstream remote; fetched both repositories; created develop/test/staging and a dedicated work branch; set repository-local default pushes to origin; added scope, requirements, task tracker, roadmap, contribution/review rules, PR template, decision record, learning notes, ignore/editor/line-ending conventions, and architecture/UI references.
- **Traceability:** task IDs map requirements to phases and future PR/check evidence. This log is required by both the contributor guide and agent guidance.
- **Scope decision:** first release uses confirmed permanent deletion, MySQL, and the required rich-text/private-note flow. Prototype-only collections/pins/favorites/archive/trash remain optional.
- **Verification:** both remotes fetched successfully at the same baseline; shared fork branches published with matching tracking; documentation audit passed (20 required files, 13 local links, 32 mapped requirements, 9 ignore cases, 2 reference hashes). Protection API read-back confirmed required PRs, admin enforcement, conversation resolution, and no force-push/deletion on all four shared branches. See [Phase 0 verification](docs/implementation/phase-00.md).
- **Limitations:** no application code or application tests exist yet; package scripts and CI arrive in Phase 1. Phase 0 changes remain subject to review; server-side protections are verified, while required CI status checks intentionally wait for Phase 1. Required independent approvals are zero for this sole-author setup; independent review is still encouraged.
- **Next:** review the Phase 0 PR and resolve any protection setup gap; start Phase 1 on a new branch after the workflow foundation is integrated.

## IMP-0002 — 2026-12-21 — Phase 0 publication evidence

- **Phase/tasks:** 0; WF-002, WF-006, WF-007.
- **Branch/PR:** chore/phase-00-project-workflow; [fork PR #1](https://github.com/MS-Ghouri/cohort-10-mern-17082-muhammad/pull/1) targeting develop.
- **Committed foundation:** 1e44e9eeba114bc065774c00c52e0d1738e2bff0.
- **Change:** recorded the successful branch publication, verified protections, and review handoff in the tracker and verification record.
- **Verification:** GitHub returned the expected PR head/base and reported mergeable=true / clean after creation. Shared branch tracking and documentation checks passed as detailed in the Phase0 record. The final evidence update is checked before its commit.
- **Limits:** PR creation is not merge/release evidence. Application tests and required CI statuses begin in Phase1. No original-repository branch has been changed.
- **Next:** integrate the reviewed foundation into develop, then create the Phase1 scaffold branch from updated develop. PR status remains the live integration record.

## IMP-0003 — 2026-12-21 — clean upstream submission policy

- **Phase/tasks:** 0; REL-002.
- **Branch/PR:** chore/phase-00-project-workflow; fork PR #1.
- **User requirement:** keep AGENTS.md and unnecessary internal development files out of the original repository while preserving implementation records locally/in the fork.
- **Change:** added an explicit delivery allow-list, submission guide, and read-only changed-path/history auditor. Final source is a clean submission branch from upstream/main populated from the accepted fork release; no internal development commits are merged into it. Updated contributor/agent guidance, roadmap, requirements, tracker, and README to agree.
- **Verification:** unchanged upstream/main passed the audit with0 rejected paths; the internal development HEAD was correctly rejected with16 disallowed paths. Python source compilation passed. Documentation audit passed with17 local links,33 mapped requirements,9 ignore cases, and2 reference hashes; diff whitespace passed. VS Code launch returned successfully and a Code process was observed. The saved external roadmap was synchronized with the new clean-submission flow.
- **Limits:** no release/submission branch or upstream PR exists yet. The audit is a scope guard, not a secret scan or application test. Delivery files still need content review and real application checks at release time.
- **Next:** keep this policy during every phase and use it when preparing the final release. The project folder was opened on the user's PC for inspection.

## IMP-0004 — 2026-12-21 — Phase0 reviewed and merged

- **Phase/tasks:** 0; WF-003, WF-004, WF-005, REL-002.
- **Review:** inspected PR#1 changes, documentation, submission auditor/policy, review threads, reviews, and check/status endpoints. No review comments or threads existed; there were no CI check runs, as expected before Phase1. The empty aggregate status was not treated as a passing CI run.
- **Verification:** Phase0 audit passed20 required files,17 local links,33 mapped requirements,9 ignore cases,2 reference hashes; diff whitespace passed. No blocking issue found in the reviewed scope.
- **Merge:** user-authorized PR#1 merged into fork develop at efbd20585d7842f749a0bd7d3d8289b6b031b3c8. Local develop fast-forwarded; the new Phase1 branch was cut from this merge.
- **Limits:** original/test/staging/main branches were not promoted. Phase0 review was performed by the implementing assistant; no independent reviewer approval is claimed.

## IMP-0005 — 2026-12-21 — Phase1 runnable TypeScript foundation

- **Phase/tasks:** 1; APP-001, OPS-001, QA-001/QA-002 foundation, SEC-003 baseline.
- **Branch:** chore/phase-01-typescript-scaffold, based on merged develop.
- **Implemented and why:** npm frontend/backend workspaces and exact lockfile for reproducibility; strict TypeScript and separate build/test configurations; React18/Vite connection preview; Express5 app/server split for testability; Zod configuration validation; Pino/redacted request logs and generated IDs; standard errors and body limits; Helmet/CORS baseline; bounded shutdown; Mocha/Chai/Sinon/Supertest and Jest/RTL behavior tests; pinned read-only CI; setup/testing docs and ADR-0002.
- **Dependency decision:** TypeScript5.9.3 satisfies tested tool peers; registry-latest TS7 did not. Patched glob15.0.9/minimatch11.0.20 overrides resolve development-tree advisories and require reinstall/test verification. Only reviewed esbuild/parcel watcher install scripts were approved by exact version.
- **Verification:** clean npm ci and full npm run check passed:22 backend tests,10 frontend tests, lint/format/typecheck and both builds. Coverage scope measured backend97.36% lines/82.4% branches; frontend100% lines/91.3% branches. Audit reported0 vulnerabilities. Actual browser/API connection passed;390px mobile had no overflow. A strengthened config test caught and verified a corrected URL-validation edge case. See [Phase1 verification](docs/implementation/phase-01.md); remote CI/publication evidence is appended separately.
- **Boundaries:** no MySQL/auth/notes CRUD/TipTap/SonarQube yet. Health reports HTTP liveness only. Current JSON transport limit must be reconciled with the later character-based note limit. Required CI status enforcement follows the first successful GitHub run.
- **Next:** finish validation, publish a focused Phase1 PR against fork develop, and preserve clean upstream-submission policy.

## IMP-0006 — 2026-12-21 — Phase1 CI and publication evidence

- **Phase/tasks:** 1; APP-001, OPS-001, QA-002 foundation.
- **Branch/PR:** chore/phase-01-typescript-scaffold; [PR#2](https://github.com/MS-Ghouri/cohort-10-mern-17082-muhammad/pull/2) targeting fork develop.
- **Foundation commit:**38841c818a97223ab995b56029ff9fbfd8694342.
- **Change:** recorded actual publication and Linux CI evidence, setup/verification status, and required quality-check enforcement. The fork's four shared branches now require GitHub Actions quality with strict up-to-date checks; existing protections remain in place.
- **Verification:** [run50860411842](https://github.com/MS-Ghouri/cohort-10-mern-17082-muhammad/actions/runs/50860411842) passed every quality step. API read-back confirmed quality/app15368/strict on all four branches. Compiled API production-start smoke passed separately; project docs/requirements/ignore/reference and whitespace checks passed.
- **Limits:** Phase1 PR remains open for review. Required checks expand with future features; this is not SonarQube or complete application acceptance. Database/auth/notes are still later phases. The newest evidence-only commit reruns CI and is tracked on the linked PR.
- **Next:** review Phase1 before merging; Phase2 implements MySQL and contracts on a new feature branch after integration.

## IMP-0007 — 2026-12-21 — approved Notesify brand

- **Phase/tasks:** 1; BRAND-001; update to the open Phase1 PR#2.
- **User decision:** app name Notesify; slogan exactly “your daily notes keeper”.
- **Change and purpose:** replaced the working Still brand in the live header/accessibility label, slogan/footer, page metadata, package names, and active README/design notes. Updated the editable prototype, user's standalone copy, and downloadable HTML so they share the approved identity. Recorded the requirement/task for future screens. Older verification screenshots remain historical evidence of the previous working name.
- **Verification:** workspace links/lockfile regenerated; npm run check passed (lint, format, types,22 backend +10 frontend tests, builds). npm install reported0 audit findings. Actual browser title, accessible Notesify home label, exact slogan, and Connection ready verified;390px mobile had no overflow. [Updated brand preview](docs/implementation/screenshots/notesify-brand.png). GitHub CI runs on the updated PR commit.
- **Limits:** repository URL/folder and API response contract are unchanged; this is a branding change within the Phase1 foundation, not a new application feature or release.

## IMP-0008 — 2026-12-25 — Phase 1 review and merge

- APP-001, OPS-001, BRAND-001. Reviewed the PR #2 changes including configuration, HTTP behavior, logging, shutdown, preview and tests. No open review threads or independent approvals. No blocking finding for Phase 1. The JSON byte limit remains a Phase 5 decision.
- Git diff whitespace check, local npm run check (22 backend and 10 frontend tests) and GitHub Actions run 50863642843 passed at 4c4c476. With approval, merged [PR #2](https://github.com/MS-Ghouri/cohort-10-mern-17082-muhammad/pull/2) into fork develop at 700e1cb. Fast-forwarded local develop and created feat/phase-02-mysql-contracts.

## IMP-0009 — 2026-12-25 — Phase 2 database and API contracts

- DATA-001, API-001, QA-001, QA-002 and SEC-001 data layer. Branch feat/phase-02-mysql-contracts targets fork develop. Deferred lessons are tracked in docs/learning.md.
- Added pinned MySQL 8.4 Compose services. Development persists and the temporary test instance has independent credentials. Local passwords are generated into ignored backend/.env. Knex orders migrations. mysql2 runs parameterized queries through a bounded pool that closes during shutdown.
- Added unique user emails, timestamps, user-to-note cascade, sort and full-text indexes. Each repository operation scopes notes to the owner. Tested cross-user denial at the repository layer. Phase 3 will supply the verified identity.
- Added docs/openapi.yaml, development Swagger UI, typed responses and strict Zod schemas. Chose the endpoint table's data.note wrapper for single-note responses. Require at most 72 UTF-8 bytes for bcrypt compatibility. Optional search remains separate.
- GET /api/live reports HTTP availability. GET /api/health verifies both tables and the UI expects db=up. Generic 503 errors keep database details private.
- Fixed initial startup timing by waiting for Compose health, a Knex driver typing mismatch and the Windows coverage reporter's invalid virtual filename. Combined the integration and regular suites for LCOV. Pinned parse5 8.1.1 across a major version in the Jest tree after npm audit flagged the older parser. Disabled the optional Scarf postinstall.
- Local verification passed. Fresh migration, repeat without pending changes, test service recreation and four isolated MySQL tests. npm run check passed with 36 backend and 11 frontend tests, lint, formatting, type checks and builds. Backend line coverage 98.73% and frontend 100% in the configured scope. npm audit reported zero findings. Browser preview and Swagger worked. Compiled API returned 200 when ready and 503 for an unreachable database while liveness stayed 200. Production docs returned 404.
- Next steps are review and Phase 3 auth. Note HTTP endpoints and the editor are still planned. See docs/setup.md for recovery. No upstream submission or shared release promotion.

## IMP-0010 — 2026-12-25 — Phase 2 review and merge

- Reviewed [PR #3](https://github.com/MS-Ghouri/cohort-10-mern-17082-muhammad/pull/3) at c214e98 for DATA-001, API-001 and storage isolation. Checked migration ordering, SQL placeholders, user constraints, request validation, readiness and CI. No blocking finding, pending threads or independent review approvals. Keep the note transport limit and safe preview generation on the Phase 4 and 5 checklist.
- GitHub Actions 51830068918 passed. Local npm run check passed with 36 backend and 11 frontend tests and builds. Whitespace checks passed. Merged into fork develop at ea2b5b06675ab7a57286f110d1f58256d1af8877 and created feat/phase-03-authentication from that commit.

## IMP-0011 — 2026-12-25 — Account access and profile

- AUTH-001 to AUTH-003, PROFILE-001, SEC-003 and UI-001/002. Phase 3 branch feat/phase-03-authentication targets fork develop.
- Signup stores a bcrypt hash with cost 11 and creates the first session atomically. Login returns one generic credentials error. Added a 24-hour signed HttpOnly cookie and a MySQL session row to enable revocation. Logout removes the row and cookie. The startup helper adds a random signing key without replacing existing local database credentials.
- Authentication writes require an allowed origin, a custom header and JSON with an 8 KiB limit. A shared per-process limiter caps registration and login at ten requests per IP in 15 minutes. Pino records user IDs and actions. See docs/setup.md for deployment limits and migration recovery.
- Added React routes for login, signup, a protected dashboard shell, profile, expiry and unknown routes. Added an original landscape, local fonts and mobile styling. Updated OpenAPI and the revision queue. Selected the patched React Router 7 release after the v6 dependency audit raised findings.
- Verified migration 003 and a repeat run, 43 backend tests including real MySQL flows and 16 frontend tests. npm run check passed lint, formatting, typing, coverage and builds. Configured line coverage was 99.14% backend and 98.05% frontend. npm audit returned zero findings. All 66 local OpenAPI references resolved.
- Checked browser registration, a fresh profile page load, logout, login again and redirection after logout against the temporary MySQL service. Removed the single fictional test account. [Desktop login](docs/implementation/screenshots/notesify-login.png) and [mobile signup](docs/implementation/screenshots/notesify-signup.png).
- Dashboard currently shows a count and empty state. Phase 4 will add the paginated owned-note list. No upstream changes.

## Entry template

```text
## IMP-0002 — YYYY-MM-DD — short result
- Phase/tasks:
- Branch/PR:
- Change and purpose:
- Verification and result:
- Limitations or follow-up:
- Next:
```
