# ADR-0001 — initial scope and development workflow

- Date: 2026-12-21
- Status: accepted baseline from the user's phase/workflow instructions; implementation reviewed through Phase0 PR.

## Context

The repository has only an initial README and CodeRabbit configuration. The supplied architecture defines a private MySQL-backed notes app. The HTML concept includes extra features. The user requested short phases, explicit develop/test/staging/main checkpoints, feature branches, a final original-main submission, and a record of every implementation.

## Decisions

1. Keep the required MySQL/TypeScript/private-note scope and permanent deletion confirmation for release1.
2. Use the ivory/sage visual direction while excluding prototype-only features from the core data model.
3. Route changes through fork develop/test/staging/main and submit upstream main through a PR, respecting maintainer rules.
4. Create a focused branch per feature/task and update IMPLEMENTATION_LOG.md plus task evidence in every implementation PR.
5. Start tests/security with code, add CI in Phase1, and make server-side protection status explicit.
6. Use Markdown task tracking initially because fork Issues is currently disabled. Enabling Issues is optional, not required to begin.

## User refinement — clean upstream content

Keep internal development records and agent instructions in the fork only. Final delivery is prepared on a fresh submission branch from upstream/main using approved release files; do not merge internal development commits. Verify both changed files and proposed history before the upstream PR. This refines the final submission source without changing the fork’s develop/test/staging/main promotion path.

## Consequences

Four shared branches add promotion/synchronization overhead; avoid independent feature work on test/staging/main. Branches do not create environments. Required work stays explainable and traceable. Optional features require separately agreed schema/API scope. No application completion or automated check is implied by these documents.
