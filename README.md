# Notesify

*your daily notes keeper*

Cohort 10 assignment for Muhammad Shayan Ghouri. A private, rich-text notes web application with a warm ivory and sage interface.

**Current stage** · Phase 2 merged into develop. Phase 3 adds signup, login, logout and profile. The dashboard shows the current note count. Listing and editing notes follow in later phases.

## Start here

- [Implementation log](IMPLEMENTATION_LOG.md): every delivered change and its verification.
- [Roadmap](docs/roadmap.md): phases, deliverables, and exit criteria.
- [Requirements](docs/requirements.md): first-release acceptance criteria.
- [Task tracker](docs/tasks.md): implementation status and evidence.
- [Contributing](CONTRIBUTING.md): branches, commits, checks, reviews, and promotions.
- [Git workflow](docs/git-workflow.md): fork/upstream relationship and safeguards.
- [Architecture reference](docs/reference/Notes-App-Architecture.pdf) and [UI concept](docs/design/prototype.html).

## Intended application

TypeScript frontend and backend, React, Express, MySQL, Zod, TipTap, Pino, Mocha/Chai, Jest, and SonarQube, following the supplied design. See the workspace manifests and lockfile for pinned dependencies.

Required scope: registration/login/logout, profile, private paginated notes, create/read/update/delete, rich text, validation, loading/error/empty states, responsive UI, logging, automated checks, and documented local setup.

The standalone prototype is a visual reference with fictional session-only data. It includes optional ideas that are not part of the first-release contract. Open it in a browser; it does not demonstrate real authentication, persistence, routing, or backend security.

## Workflow

`feature → develop → test → staging → fork main → clean submission branch → pull request to original main`

[Clean upstream submission policy](docs/upstream-submission.md): agent guidance, implementation logs, internal plans, prototype/reference copies, and unnecessary local files stay in the fork. Only reviewed application/delivery files reach the original repository.

New features start from `develop`; shared branches receive reviewed PRs. Tests run throughout development. The original repository's maintainers decide whether to merge upstream submissions and may require a different target.

## Running and checks

Start Docker Desktop and use Node 26.13.1 with npm 11.20.0 from this root.

```sh
npm ci
npm run db:init
npm run db:up
npm run db:migrate
npm run dev
```

Open http://localhost:5173. The browser checks API readiness on 127.0.0.1 port 5000 through the frontend proxy, then restores the session or shows login. Run db:init again when upgrading from Phase 2 to add the missing local signing key. Stop with Ctrl+C. PowerShell users can use npm.cmd if npm.ps1 is blocked by execution policy.

```sh
npm run check
npm audit
```

The combined check runs lint, formatting, strict typing, backend/frontend tests with coverage, and builds. [Setup](docs/setup.md) and [testing details](docs/testing.md) explain the commands, environment, and current boundaries. Use /api/live for liveness, /api/health for readiness and /api/docs/ for local API documentation.

No real passwords, tokens, cookies, or environment files belong in Git. Use fictional development/test data.
