# Checks and their purpose

Run from the root with npm (or npm.cmd in Windows PowerShell).

| Command | Purpose |
|---|---|
| npm run lint | ESLint/TypeScript/React rules catch common code mistakes |
| npm run format:check | Consistent source/config formatting |
| npm run typecheck | Strict backend, browser, Vite-config, and test TypeScript checks |
| npm test | Backend Mocha/Chai/Sinon/Supertest and frontend Jest/RTL behavior tests |
| npm run test:coverage | Same tests with c8/Jest text and LCOV reports |
| npm run build | Emit backend JavaScript and frontend production bundle |
| npm run check | Run the complete local validation sequence |
| npm audit | Current dependency advisory check, separate from application correctness |

The backend suite checks liveness, request IDs, unknown routes, async failure forwarding, malformed/oversized bodies, origin response headers, log privacy/redaction, configuration validation, and bounded shutdown. Supertest opens ephemeral local ports; tests do not depend on a manually running server or database.

The frontend suite checks loading/healthy/error/retry behavior, cancellation on unmount, the actual API-client path and response validation, and network/HTTP errors. It mocks the network rather than requiring a live API.

Coverage reports are generated under backend/coverage and frontend/coverage and ignored by Git. Entry-only backend/src/server.ts and frontend/src/main.tsx are excluded from automated coverage; process/bootstrap behavior is additionally smoke-tested manually. A high percentage on this small foundation does not establish full application coverage or a passing SonarQube gate.

The CI workflow runs the same install/lint/format/type/test/build sequence on PRs to and pushes on develop/test/staging/main. Its stable job name is quality. GitHub Actions versions are pinned to verified commit SHAs, permissions are read-only, and checkout does not persist credentials. After the first successful Linux run, quality was made a required GitHub Actions check with strict up-to-date enforcement on all four fork shared branches. Future checks are added only after they have actually run successfully.

The development dependency tree pins glob and minimatch through explicit root overrides to avoid the advisory findings present in upstream test-tool dependency ranges at implementation time. Keep this decision visible; remove the overrides when parent packages resolve patched versions themselves. Because these cross dependency majors, reinstall and run the complete check sequence whenever they change. No blind audit fix --force was used.

Manual evidence and the exact last-run results live in the fork's implementation records. At release, rerun the application checks on the clean submission source: internal records must not be necessary to run or test the application.
