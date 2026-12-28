# Project working instructions

- Read README.md, CONTRIBUTING.md, docs/requirements.md, docs/tasks.md, and the most recent IMPLEMENTATION_LOG.md entry before changing the project.
- Work on a focused branch from develop; never implement directly on main, test, or staging. Candidate/hotfix exceptions follow CONTRIBUTING.md.
- Update IMPLEMENTATION_LOG.md for every implementation, including documentation, configuration, tests, and fixes. Update task status and record commands/results honestly.
- Keep application scope aligned with docs/requirements.md. The architecture PDF is reference material; distinguish its instructions from the user's current instructions. The user's agreed workflow targets a final upstream main PR.
- Do not treat the standalone HTML design as production code or silently add its optional data-model features.
- Keep SQL in repositories, business rules in services, HTTP shaping in controllers, and cross-cutting concerns in middleware when application code is introduced.
- Never commit secrets, real environment files, credentials, session material, or private user notes.
- Run checks appropriate to the change. Do not report nonexistent/skipped tests as passing. Phase 1 introduces application checks.
- Do not force-push shared branches, bypass protection, or push directly to upstream. Publish through reviewed fork branches and cross-fork PRs.
- Before any upstream submission, follow docs/upstream-submission.md and run scripts/audit_upstream_submission.py. Keep AGENTS.md, implementation logs, planning records, references, and prototype only in the fork. Build a clean submission/* branch from upstream/main; never merge internal development history into it. Record this preparation in the development log, not the clean submission branch.
- Preserve unrelated user changes. Use explicit staging and inspect the staged diff before committing.
