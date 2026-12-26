# Checks and their purpose

Run from the root with npm (or npm.cmd in Windows PowerShell). For database tests, coverage or the full check, start Docker and complete [local setup](setup.md).

| Command | Purpose |
|---|---|
| npm run lint | ESLint/TypeScript/React rules catch common code mistakes |
| npm run format:check | Consistent source/config formatting |
| npm run typecheck | Strict backend, browser, Vite-config, and test TypeScript checks |
| npm test | Backend Mocha/Chai/Sinon/Supertest and frontend Jest/RTL behavior tests |
| npm run test:db | Run the real MySQL integration suite in the isolated test database |
| npm run test:coverage | Run all suites including MySQL and write text and LCOV reports |
| npm run build | Emit backend JavaScript and frontend production bundle |
| npm run check | Run the complete local validation sequence |
| npm audit | Current dependency advisory check, separate from application correctness |

The database-independent backend suite checks liveness, request IDs, unknown routes, async failure forwarding, malformed/oversized bodies, origin response headers, log privacy/redaction, configuration validation, and bounded shutdown. Supertest opens ephemeral local ports; tests do not depend on a manually running server or database.

The integration suite always uses the loopback notesify_test service with its own credentials. It migrates fresh tables, repeats migrations, creates fictional accounts and verifies unique email, owner-only mutations, ordering, pagination and cascade deletion. The test account has no grants on the separate development service. The CI job creates only the test container and stops it after checks. A missing test service fails the check.

The frontend suite checks loading/healthy/error/retry behavior, cancellation on unmount, the actual API-client path and response validation, and network/HTTP errors. It mocks the network rather than requiring a live API.

Coverage reports are generated under backend/coverage and frontend/coverage and ignored by Git. Backend coverage uses lcovonly and filters after source mapping to avoid invalid generated HTML filenames on Windows. Type-only declarations, entry-only backend/src/server.ts and frontend/src/main.tsx are excluded from automated coverage; process/bootstrap behavior is additionally smoke-tested manually. A high percentage on this small foundation does not establish full application coverage or a passing SonarQube gate.

The CI workflow runs the same install/lint/format/type/test/build sequence on PRs to and pushes on develop/test/staging/main. Its stable job name is quality. GitHub Actions versions are pinned to verified commit SHAs, permissions are read-only, and checkout does not persist credentials. After the first successful Linux run, quality was made a required GitHub Actions check with strict up-to-date enforcement on all four fork shared branches. Future checks are added only after they have actually run successfully.

The development dependency tree pins glob, minimatch and parse5 through explicit root overrides to avoid the advisory findings present in upstream test-tool dependency ranges at implementation time. Keep this decision visible; remove the overrides when parent packages resolve patched versions themselves. Because these cross dependency majors, reinstall and run the complete check sequence whenever they change. The parse5 override crosses a major version for Jest/jsdom. Keep the browser-style tests green and remove it when jsdom accepts a patched version. The optional Scarf reporting postinstall script is disabled.

Manual evidence and the exact last-run results live in the fork's implementation records. At release, rerun the application checks on the clean submission source: internal records must not be necessary to run or test the application.


## Account checks

The backend integration suite registers fictional users on the loopback test database. It checks duplicate emails, password hashes, session cookies, profile visibility, logout revocation, expiry, origin and header checks, request size, rate limits and production cookie flags. It removes the temporary users after each case. The browser tests cover form validation, password visibility, network retries, protected navigation, sign-in, account details, failed sign-out and expiry.

For a manual check, register a fictional account, load /profile in a new page, log out and load /profile again. The second visit must land on /login. Verify that you can then log in with the same account. Notes are a count and empty state until the list feature is ready.
