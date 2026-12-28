# Notesify verification

Run commands in the repository root with the Node.js version in .nvmrc and npm 11. On Windows PowerShell, use npm.cmd or npx.cmd if the script wrappers are blocked.

## Clean installation and automated tests

1. Install the locked dependencies with `npm ci`. Run `npm run db:init` to prepare local credentials.
2. Start Docker and run `npm run db:up`. The browser and integration tests use the loopback notesify_test database with its own user and TEST_DB_PASSWORD. Do not point test settings at a shared environment.
3. Run `npm run check` for lint, Prettier, strict types, Mocha, Jest, MySQL integration, coverage and production builds. Both suites require at least 80% branch and line coverage. The two LCOV reports use workspace-relative source paths. scripts/coverage.mjs verifies them and combines them into coverage/notesify.info relative to the root, including on Windows.
4. Install the browser once with `npx playwright install chromium --only-shell`. Alternatively, set `$env:PLAYWRIGHT_CHANNEL='chrome'` for an existing Chrome installation on Windows.
5. Run `npm run test:e2e` after building. The test starts its own compiled API on 5027 and frontend preview on 4187. Leave those ports free. The test creates randomized accounts, checks a failed save and retry, reopens a bold note after refresh, checks sign-out across tabs, denies a second user access, and verifies mobile edits and permanent deletion. A second test exercises custom collections, typed templates, checklist updates, search, favorites, archive and restore at desktop and phone widths. A third journey checks keyboard navigation on a narrow screen, including form validation, the sidebar, editor, profile, unknown pages and sign-in. The fourth journey checks a stale deletion and a failed logout across tabs. The tests also simulate a lost logout response and stale checklist updates. Each test removes its own generated accounts. Failure screenshots stay in the ignored test-results directory.
6. Run `npm audit` separately to check dependency advisories. Keep the scanner-specific axios and node-forge pins under review when upgrading @sonar/scan.

For quicker iterations use `npm test` for database-independent tests or `npm run test:db` for MySQL integration. The GitHub quality job installs locked dependencies and runs the build and browser tests on Linux. SonarQube runs separately because the developer's local server is inaccessible to hosted runners. No local scanner token belongs in a PR.

## Local notes performance

Run `npm run benchmark` from the root with the test MySQL service running. This separate timing check creates a temporary account with 100 formatted notes. It makes authenticated HTTP requests through Express and MySQL, checks the returned data and removes the account afterwards. The list returns ten notes. The read opens one full note.

Each endpoint gets one warm-up and 30 sequential measurements. The report shows the median, 95th percentile and maximum in milliseconds. Every measured request must finish in under 300 ms. This local check includes the test client's overhead and excludes browser rendering, concurrent users and external network latency. Run it separately from CI to avoid shared-runner timing noise.

## SonarQube Community Build

For a local evaluation instance with the embedded database, start Docker and run this command once.

```powershell
docker run -d --init --name notesify-sonar -p 127.0.0.1:9018:9000 -e SONAR_ES_BOOTSTRAP_CHECKS_DISABLE=true -e SONAR_TELEMETRY_ENABLE=false sonarqube@sha256:823d10b1fb7b1524c9abd339f13caefbe52a5d1e26f5b3d436099b0aa7e941dc
```

For an existing container use `docker start notesify-sonar`. Stop it with `docker stop notesify-sonar` when finished. Reserve this configuration for local evaluation. See the [SonarQube local setup guide](https://docs.sonarsource.com/sonarqube-community-build/try-out-sonarqube).

- At [the local server](http://127.0.0.1:9018), change the initial administrator password and create a private project with key notesify. Use the JavaScript and TypeScript Sonar way profiles.
- Copy the Sonar way gate into a project-specific gate called Notesify. Set new coverage to at least 80%, new duplication to at most 2.9%, new issues to zero and new security hotspot review to 100%. Assign the gate to this project and use Previous Version for new code. The first analysis establishes a baseline. Keep the version constant between changes to the same milestone.
- Generate a project analysis token. Provide it to the current shell through SONAR_TOKEN using your secret manager. The default host is http://127.0.0.1:9018. Override SONAR_HOST_URL only for an authorized instance. Avoid putting tokens in files tracked by Git, commands or screenshots.
- After `npm run check`, run `npm run sonar` in the same checkout. The scanner imports [JavaScript and TypeScript coverage](https://docs.sonarsource.com/sonarqube-community-build/analyzing-source-code/test-coverage/javascript-typescript-test-coverage) and waits for the quality gate. Check the [project dashboard](http://127.0.0.1:9018/dashboard?id=notesify) for overall and new-code results separately. Review reported hotspots in context and record evidence. A test run alone cannot establish a passing gate.

## Demonstration

Start the migrated application with `npm run db:migrate` and `npm run dev`. Use the same hostname throughout. Register a fictional account, create a note with a heading, a list and a link, then save and refresh. Reopen it, edit it and cancel a deletion. Copy its address, sign out and sign in as a second test user. Confirm the note is absent from the list and the copied address shows “Note not found”. Return as the owner, delete the note and confirm the profile count changes. Use only disposable notes for this demonstration.
