# Task tracker

States: TODO, IN PROGRESS, REVIEW, DONE, BLOCKED. DONE requires acceptance evidence. A document describing future behavior is not implementation evidence. Every implementation PR updates this tracker and IMPLEMENTATION_LOG.md.

| Task | Phase | Requirement(s) | State | Evidence / next action |
|---|---|---|---|---|
| Establish verified remotes and push defaults | 0 | WF-001 | DONE | origin/upstream fetched; local config verified; see phase00 record |
| Establish shared branches and work branch | 0 | WF-002 | DONE | develop/test/staging pushed to origin; each tracks its matching remote branch |
| Add scope, roadmap, tracker, implementation records | 0 | WF-003 | DONE | PR#1 reviewed and merged; IMP-0004 |
| Add contribution/review/templates/file conventions | 0 | WF-004 | DONE | PR#1 reviewed and merged; Phase1 introduces CI |
| Preserve architecture and label prototype scope | 0 | WF-005 | DONE | Reference scope reviewed in merged PR#1 |
| Publish workflow branch and open PR | 0 | WF-006 | DONE | [PR #1](https://github.com/MS-Ghouri/cohort-10-mern-17082-muhammad/pull/1) targets fork develop; foundation commit1e44e9e |
| Configure and verify shared-branch protections | 0 | WF-007 | DONE | GitHub API read-back confirmed PR requirement, admin enforcement, conversation resolution, no force/deletion on all four branches; future required checks remain QA-002 |
| Scaffold TypeScript apps/toolchain and CI | 1 | APP-001,QA-001,QA-002 | DONE | [PR#2](https://github.com/MS-Ghouri/cohort-10-mern-17082-muhammad/pull/2); clean install/local checks32 tests; Linux CI quality passed; required check enforced; see phase-01.md |
| Add logging/errors/config/shutdown | 1 | OPS-001,SEC-003 | DONE | Config/log privacy/error/shutdown behavior checks pass; see phase-01.md |
| Create DB service/migrations/pool/test isolation | 2 | DATA-001,QA-001 | DONE | PR #3 merged at ea2b5b0. IMP-0009, migrations replayed, four real MySQL tests, readiness and ownership checks |
| Define OpenAPI/Zod/contracts | 2 | API-001 | DONE | PR #3 merged at ea2b5b0. IMP-0009, OpenAPI 3.1, Swagger UI, Zod, typed envelopes and validation tests. Account endpoints follow in Phase 3. Notes remain planned |
| Implement registration/login and auth screens | 3 | AUTH-001,AUTH-002,SEC-003,UI-001,UI-002 | REVIEW | IMP-0011, validated forms, bcrypt, cookie sessions, generic login errors, duplicate and request-limit tests |
| Implement session/logout/profile/protected routing | 3 | AUTH-003,PROFILE-001,SEC-001 | REVIEW | IMP-0011, protected dashboard and profile, restore, expiry, logout and reuse checks |
| Implement private paginated read/dashboard | 4 | NOTE-001,NOTE-002,UI-001,UI-002,SEC-001 | TODO | Include cross-user404 and page limits |
| Implement create/edit/save/cancel | 5 | NOTE-003,NOTE-004,EDIT-001 | TODO | Persistence, validation, failed-save drafts |
| Implement confirmed permanent deletion | 5 | NOTE-005,SEC-001 | TODO | Ownership and pagination refresh |
| Implement rich text/sanitization | 6 | EDIT-002,SEC-002 | TODO | Round-trip/unsafe-markup/link checks |
| Finish responsive/keyboard/state behavior | 6 | UI-001,UI-002 | TODO | Narrow/wide layouts and focus behavior |
| Complete integration/quality analysis | 7 | QA-001,QA-002,QA-003,SEC-001,SEC-002,SEC-003 | TODO | Recorded checks/coverage/gate |
| Finish local setup and demonstration docs | 7 | DOC-001 | TODO | Clean environment walkthrough |
| Define clean upstream file/history policy | 0 | REL-002 | DONE | User correction implemented in merged PR#1; IMP-0003 |
| Release and clean upstream main submission | 8 | REL-001,REL-002 | TODO | Audit clean submission file/history scope; candidate/tag/PR tracked; upstream merge separate |
| Apply approved Notesify name and slogan | 1 | BRAND-001 | DONE | PR #2 merged in 700e1cb. User branding update; IMP-0007; screen/title/prototype/docs and workspace metadata updated |
| Optional enhancements | 9 | Separately scoped | TODO | Prioritize only after required release |

Use requirement IDs in branches/PRs and tests where useful. Record the actual PR URL and commit evidence when available; do not invent links or mark a future check passed.
