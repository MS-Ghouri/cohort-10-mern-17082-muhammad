# Learning record

## Phase0 — repository foundation

- A fork is a separate repository. origin points to our fork; upstream points to the original. Pull requests propose changes between branches/repositories without automatically merging them.
- develop integrates work; test and staging hold candidates; main records stable releases. Branch names do not create servers or databases.
- Test checks should run while a feature is built. A test branch is an acceptance checkpoint, not the only place tests run.
- Git cannot store both a test branch and test/something in the same refs namespace; use qa/* for test-improvement branches.
- A tracked requirement, focused PR, implementation log, verification evidence, and release tag explain what changed and why.
- Repository-local push defaults reduce accidental destination mistakes. They are not a security boundary.
- Review rules should recognize TypeScript props and centralized async error forwarding instead of demanding duplicate mechanisms.
- Source code can be reverted; a revert cannot by itself recover deleted user data.

After each phase add a short explanation of the important concepts, one worked example, any difficulty encountered, and the validation that proved the result.

## Phase1 — why these pieces exist

- A workspace gives frontend/backend separate dependency boundaries with one install and lockfile.
- app.ts constructs request handling; server.ts owns listening and process signals. This makes Supertest checks independent of fixed ports.
- Strict TypeScript catches invalid shapes before runtime; Zod checks values arriving at runtime, such as environment strings.
- A request ID connects a client response to its logs. Avoiding raw bodies/cookies/query values keeps note and login data out of logs.
- Express5 forwards rejected returned promises to the error middleware, so no duplicate wrapper is needed.
- A test should fail if its promised behavior breaks: configuration rejection, draft UI connection states, HTTP failures, and cancellation are checked explicitly.
- A lockfile fixes versions; npm ci proves the saved dependency graph installs. Explicit transitive overrides need full compatibility checks rather than a blind force fix.
- Database liveness/readiness and authentication are separate concepts. Phase1 reports only what it can verify: this HTTP service responds.
