# Contributing

## One small, explainable change

Choose a task from [the tracker](docs/tasks.md), clarify its acceptance criteria, then create a focused branch from updated `develop`. A phase may use several feature PRs. Preserve unrelated changes; do not reset or force-push shared history.

Use `feat/`, `fix/`, `chore/`, `docs/`, or `qa/` prefixes. Use `qa/` for test changes because the shared branch `test` prevents Git refs named `test/something`.

## Local workflow

```sh
git fetch origin
git switch develop
git pull --ff-only origin develop
git switch -c feat/NOTE-001-create-note
# implement, inspect the diff, and run relevant checks
git add <explicit-paths>
git commit -m "feat(notes): create owned notes with title validation"
git push -u origin HEAD
```

Open the PR against **your fork's develop**, not upstream main. Use task IDs in the branch or PR, and meaningful Conventional Commit messages. Do not stage unrelated files with an unreviewed bulk add. Upstream submissions are deliberate milestone operations.

## Required PR contents

- Problem/requirement and resulting behavior.
- Task IDs and updated acceptance status/evidence.
- An entry in [IMPLEMENTATION_LOG.md](IMPLEMENTATION_LOG.md).
- Relevant checks and their actual result. Distinguish not run, skipped, failed, and passed.
- UI images for visible changes; migration and recovery details when relevant.
- Material limitations and tracked follow-up work.

## Definition of done

Behavior and failure cases match the requirement; relevant checks pass; documentation is current; no secrets or real test data are introduced; review findings are resolved or explicitly tracked. Frontend changes consider keyboard use and narrow layouts. Backend data access enforces user ownership. A feature is not complete merely because its happy path renders.

Phase 0 has no app test commands. Phase 1 introduces lint/type/build/test checks, and they expand with the code. Do not claim application tests pass before they exist. Automated checks supplement review; CodeRabbit does not replace a human reviewer where one is available.

## Promotions and releases

Promote a frozen candidate by PR through `develop → test → staging → main`. Run validation before each promotion; a branch name is not evidence that checks passed. Use merge commits for these long-lived promotions to preserve ancestry. Small feature PRs may use squash merge.

Do not independently develop features on test/staging/main. Candidate fixes use a reviewed branch cut from the candidate and are merged back to develop. Keep released promotions reconciled into develop. Urgent release fixes start from main and must also reach develop.

Record release tags, source commit, check evidence, and changelog. A source change requires updated candidate verification. Final submission uses a clean submission/<version> branch based on upstream/main, populated only with reviewed delivery files from the accepted fork main release. Open that branch’s PR to upstream/main, subject to maintainer rules and approval. Keep internal files and their commit history out, as specified in [the submission policy](docs/upstream-submission.md).

## Learning and decisions

Record meaningful architecture choices in `docs/decisions/`. Add brief learning notes after each phase. Prefer simple layers with clear responsibilities over patterns that cannot be explained. Keep implementation records factual and concise.
