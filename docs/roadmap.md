# Development roadmap

Current work: **Phase1 runnable foundation implemented, verified locally and in CI, PR#2 awaiting review**. Phase0 PR#1 merged into develop at efbd20585d7842f749a0bd7d3d8289b6b031b3c8. The task tracker and implementation log record evidence; a phase is complete only when its exit criteria are met.

| Phase | Deliverables | Exit criteria |
|---|---|---|
| 0 — Workflow | Verified remotes; develop/test/staging/work branches; contribution and agent rules; requirements, tasks, log, decisions, PR template; repository safeguards | Configuration and documents verified; work pushed to fork with review PR; protection status explicit |
| 1 — Skeleton | React/Express TypeScript projects; validated configuration; app/server split; Pino/request IDs; error handling; toolchain/lockfiles; lint/type/build/test scripts; CI | Both apps start and documented checks execute successfully |
| 2 — Database/contracts | MySQL local service; users/notes migrations; pool/repositories; Zod/OpenAPI contracts; readiness; isolated test DB | Fresh schema and repeatable DB checks work; contracts agree |
| 3 — Authentication | Register/login/logout; cookies; rate limit; private routes; session restore/expiry; profile UI/API | Real auth/profile journey and relevant failure checks pass |
| 4 — Dashboard/read | Owned-note list/read; pagination; previews/timestamps; responsive app shell; loading/empty/error/404 | Paginated data works; cross-user read denied |
| 5 — CRUD | Create/update/delete; validation; plain-text editor; dirty warnings; failed-save draft retention; confirmed deletion | Data persists; complete CRUD and cross-user mutation checks pass |
| 6 — Rich text/design | TipTap formats; allow-list sanitization; safe links/previews; sage/ivory components; mobile/keyboard polish | Formatting round trips safely; required UI works at narrow/wide sizes |
| 7 — Integration/quality | End-to-end evidence; error/security review; coverage gaps; SonarQube; local setup/runbook/demo | Required checks/gate documented; clean environment demo works |
| 8 — Release/submission | Frozen candidate; test/staging/main promotion; changelog/tag; clean submission branch and upstream main PR | Traceable fork release and upstream PR status recorded |
| 9 — Optional | Search, import/export, real-time; separately agreed prototype extras | Each addition has scoped requirements, tests, and PR |

Tests, security, documentation, and the implementation log are updated during every phase. Phase 7 is whole-system verification, not the first time tests or security are implemented.

Use small PRs within phases. Keep test/staging candidates frozen while develop receives later work. Actual environments require isolated configuration/data; branch names alone create neither deployment nor data isolation.

The reference PDF states a 25 December 2026 deadline. Reassess capacity against that date before promising optional features; do not mark its earlier calendar milestones complete without evidence.

Next phase branch example: `chore/phase-01-typescript-scaffold`, created from develop after the Phase 0 foundation is integrated.
