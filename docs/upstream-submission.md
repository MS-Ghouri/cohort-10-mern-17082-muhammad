# Clean upstream submission

User requirement: the original repository must not receive our AGENTS.md, internal implementation logs, trackers, prototype/PDF references, or other unnecessary development files. Keep these in the local project and development fork for traceability.

## Release flow

`feature → fork develop → test → staging → fork main → clean submission/<version> → PR to original main`

Create submission/<version> from freshly fetched upstream/main. Copy only explicitly reviewed application/delivery files from the accepted fork release. Commit that clean snapshot on the submission branch. Do not merge or cherry-pick the internal development commits into it: even deleting internal files later leaves those files in the proposed commit history.

The normal working branch keeps implementation records. Record submission preparation in the development fork's implementation log, not in the clean submission commit. The final PR explains the source release tag/commit, validation, migrations, and any intentional exclusions.

## Keep in the fork

- AGENTS.md anywhere, agent configuration, and local tooling state.
- IMPLEMENTATION_LOG.md, task trackers, internal phase/verification/decision notes.
- Architecture PDF/reference copies, standalone prototype, scratch files, generated screenshots, and local reports.
- Internal contribution/review templates and CodeRabbit rule changes unless the original maintainers explicitly request them.
- Real environment values, secrets, logs, dependency folders, coverage/build output, or local database files.

## Deliver upstream

Application source, tests, migrations, committed lockfiles/manifests, required runtime/build/lint/test configuration, safe environment examples, required CI, and concise setup/API documentation. Prepare a submission README without links to excluded internal documents. Include any documentation explicitly required by the original assignment after reviewing its content and updating the allow-list; do not silently omit a required deliverable.

The initial path policy is [upstream-allowlist.json](upstream-allowlist.json). It is deliberately conservative and must evolve with the application's actual file layout. A path match is not a content/secret review.

## Mandatory pre-PR checks

1. Fetch upstream; identify the exact accepted fork release and current upstream/main.
2. Build a clean submission branch from that upstream base; selectively copy approved files and curate delivery documentation.
3. Run the application checks on this clean source; fork-only docs must not be needed to build/run/test.
4. Run `python scripts/audit_upstream_submission.py --candidate submission/<version>` from the development checkout. This checks changed paths and all proposed commit history against the policy without changing branches/files.
5. Review `git diff --stat upstream/main submission/<version>` and `git diff --name-status upstream/main submission/<version>`, content/secrets, README links, and the GitHub PR Files changed tab.
6. Push only to origin/submission/<version> and open a PR to the original main. Respect upstream maintainer rules. Never push directly to upstream.

The audit checks publication scope, not application correctness or release readiness. No submission branch or upstream PR is needed during Phase0.
