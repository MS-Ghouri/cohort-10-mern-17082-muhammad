# Changelog

## 1.0.3 · 2026-12-29

- Show checklist warnings only for the revision that failed. Refreshing a note keeps the checkbox mounted.
- Preserve the underlying error when a deletion lookup or cross-tab test fails. No API, migration or dependency changes since 1.0.2.

## 1.0.2 · 2026-12-28

- Permanent deletion now requires the revision from the note that the user confirmed. API clients must include expectedRevision in the DELETE body. Previously loaded clients should refresh.
- Preserve other tabs' drafts after an unsuccessful logout. A confirmed revocation still clears the old session.
- Type-check the browser journeys with the backend tests. No schema or dependency changes.

## 1.0.1 · 2026-12-28

- Confirm successful note saves on the dashboard, including for screen readers. Reloading does not replay the message.
- Match the local proxy with Node's address rules and keep the single-hop restriction.
- Test controller, service and database behavior separately. Add a repeatable local performance check for listing and reading notes. No database migration is needed.
- Update the local SonarQube scanner's node-forge dependency to 1.5.0. Runtime dependencies are unchanged.

## 1.0.0 · 2026-12-28

- Create, edit, search and recover private notes. Write formatted text, checklists, ideas, journal entries and meeting notes.
- Organize notes using collections, colors, pins, favorites, archive and trash. Navigate by keyboard or use the mobile drawer.
- Handle session changes across tabs and warn before stale edits overwrite newer work.
- Back up MySQL before applying migrations through 007. The [testing guide](docs/testing.md) covers automated checks and the browser walkthrough.
