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


## Revision queue for after delivery

Keep implementation updates short during the build. Resume hands-on lessons in this order.

1. Git and PowerShell recap, paths, staging, branching, PRs, merging and conflict practice.
2. npm workspaces, manifests, lockfile and dependencies.
3. JavaScript and strict TypeScript, including Promises and async functions.
4. React components, props, state, effects and the API client.
5. Express, ports, HTTP methods, JSON, status codes and request flow.
6. Configuration, CORS, Helmet, Zod and middleware.
7. Pino, request IDs, exception handling and shutdown.
8. Mocha, Chai, Sinon, Supertest and isolated integration tests.
9. Jest and React Testing Library.
10. ESLint, Prettier, GitHub Actions and a later SonarQube walkthrough.
11. Read the implementation together and practice explaining decisions in review.

## Phase 2 revision

- MySQL stores rows. SQL expresses queries. A migration creates or updates tables in a repeatable order. Knex tracks which migrations have already run.
- A foreign key links notes.user_id to users.id. For example, Sara asking for Ali's note must get no row. Check the owner in each query, even for edits and deletes.
- Trace the pool, placeholders, timestamps, indexes, pagination, Docker volumes and test isolation. Compare /api/live with /api/health, then trace invalid bodies through Zod to a 400 response.
- During setup, a running container could still reject connections. Waiting for a health check and replaying migrations verified readiness. Practice this with the disposable test service.


## Phase 3 revision after delivery

- Trace a registration from the React form to the Express controller, Zod middleware, bcrypt, MySQL transaction and session cookie.
- Compare authentication with note ownership. An authenticated user still needs an owner filter on each note query.
- Review the 72-byte password limit, cookie flags, origin checks, rate limiting, expiry and why deleting the session row stops a copied cookie after logout.
- Practice the same account journey in a browser and in the isolated Supertest suite. Compare an expired session with a network failure.
