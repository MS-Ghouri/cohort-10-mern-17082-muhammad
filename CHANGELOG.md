# Changelog

## Unreleased

### Added

- Phase0 requirements, roadmap, task tracking, implementation log, and learning/decision records.
- Fork/upstream workflow, PR template, contribution/agent guidance, and file conventions.
- Clearly labeled architecture and UI reference materials.

- Clean upstream delivery policy and a read-only file/history audit to keep agent guidance and internal records in the fork.

### Branding

- Approved Notesify application name and “your daily notes keeper” slogan on the running preview and editable prototype.

### Phase1 foundation

- Runnable React/Express TypeScript workspaces, validated environment, safe HTTP logging/errors, request IDs, and shutdown.
- Live connection preview, behavior tests/coverage, lint/format/type/build commands, and pinned CI workflow.
- Setup/testing documentation and implementation/decision records.

### Phase 2 storage and contracts

- Added MySQL 8.4 services, ordered migrations, pooled access, owner-scoped repositories and isolated database tests.
- Added Zod validation, OpenAPI contracts and local Swagger UI. The preview now checks MySQL via /api/health. HTTP-only monitoring moves to /api/live.
- Login, note endpoints and release promotion remain pending.
