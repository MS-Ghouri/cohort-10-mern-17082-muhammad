# Notesify

*your daily notes keeper*

Cohort 10 assignment for Muhammad Shayan Ghouri. A private, rich-text notes web application with a warm ivory and sage interface.

**Current stage:** Phase0 reviewed and merged into develop; Phase1 adds the runnable React/Express TypeScript foundation. Authentication and persistent notes are later phases.

## Start here

- [Implementation log](IMPLEMENTATION_LOG.md): every delivered change and its verification.
- [Roadmap](docs/roadmap.md): phases, deliverables, and exit criteria.
- [Requirements](docs/requirements.md): first-release acceptance criteria.
- [Task tracker](docs/tasks.md): implementation status and evidence.
- [Contributing](CONTRIBUTING.md): branches, commits, checks, reviews, and promotions.
- [Git workflow](docs/git-workflow.md): fork/upstream relationship and safeguards.
- [Architecture reference](docs/reference/Notes-App-Architecture.pdf) and [UI concept](docs/design/prototype.html).

## Intended application

TypeScript frontend and backend, React, Express, MySQL, Zod, TipTap, Pino, Mocha/Chai, Jest, and SonarQube, following the supplied design. Actual dependency versions and commands will be pinned and documented when the projects are scaffolded.

Required scope: registration/login/logout, profile, private paginated notes, create/read/update/delete, rich text, validation, loading/error/empty states, responsive UI, logging, automated checks, and documented local setup.

The standalone prototype is a visual reference with fictional session-only data. It includes optional ideas that are not part of the first-release contract. Open it in a browser; it does not demonstrate real authentication, persistence, routing, or backend security.

## Workflow

`feature → develop → test → staging → fork main → clean submission branch → pull request to original main`

[Clean upstream submission policy](docs/upstream-submission.md): agent guidance, implementation logs, internal plans, prototype/reference copies, and unnecessary local files stay in the fork. Only reviewed application/delivery files reach the original repository.

New features start from `develop`; shared branches receive reviewed PRs. Tests run throughout development. The original repository's maintainers decide whether to merge upstream submissions and may require a different target.

## Running and checks

Use Node26.13.1 / npm11.20.0, then run from this root:

```sh
npm ci
npm run dev
```

Open http://localhost:5173. The development preview checks the actual API on127.0.0.1:5000 through the frontend proxy. No database is needed yet. Stop with Ctrl+C. PowerShell users can use npm.cmd if npm.ps1 is blocked by execution policy.

```sh
npm run check
npm audit
```

The combined check runs lint, formatting, strict typing, backend/frontend tests with coverage, and builds. [Setup](docs/setup.md) and [testing details](docs/testing.md) explain the commands, environment, and current boundaries. /api/health is liveness only; database readiness arrives in Phase2.

No real passwords, tokens, cookies, or environment files belong in Git. Use fictional development/test data.
