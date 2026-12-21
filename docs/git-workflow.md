# Git and release workflow

## Remotes and intent

| Remote | Repository | Use |
|---|---|---|
| origin | https://github.com/MS-Ghouri/cohort-10-mern-17082-muhammad | Push working branches and releases to user's fork |
| upstream | https://github.com/10pshine-cohort-10/cohort-10-mern-17082-muhammad | Fetch original changes; submit reviewed cross-fork PRs |

Agreed flow: `focused work branch → origin/develop → origin/test → origin/staging → origin/main → clean submission/<version> → PR to upstream/main`.

Upstream maintainers approve/merge the final PR and can require another target. Never assume fork admin access means permission to bypass upstream workflow. Both repositories are public; commit only safe source and examples.

## Branches

- develop: integrated upcoming work.
- test: frozen candidate for acceptance checks.
- staging: approved candidate for final rehearsal.
- main: stable released/demo-ready source.
- feat/*, fix/*, chore/*, docs/*, qa/*: small reviewed tasks from develop.

Keep `clonebranch` intact until it is deliberately retired; it is not the implementation branch. Use qa/* instead of test/* to avoid Git ref namespace conflicts with test.

Tests run on feature PRs and integration changes, not only on the test branch. New feature work stays off a frozen candidate. Candidate fixes use reviewed branches from the candidate and are merged back to develop; release hotfixes also return to develop. Use normal merges to reconcile promotion history.

Feature PRs can squash; shared-branch promotions use merge commits to preserve ancestry. No force pushes or blind resets of shared branches. Fetch and inspect upstream changes at milestone boundaries before merging them into the fork.

## Clean original-repository delivery

Follow [the submission policy](upstream-submission.md). Create a clean submission branch from upstream/main using only approved delivery files from the accepted fork main release. Do not merge internal development commits into it or rely on deleting unwanted files afterward. Audit both file changes and proposed history with scripts/audit_upstream_submission.py from the development checkout. Internal records remain in the fork; the original receives only required application/delivery content.

## Local settings

Repository-local remote.pushDefault=origin and push.default=current keep an ordinary push aimed at the fork's same-named branch. Shared branches explicitly use origin as pushRemote. After publication, develop/test/staging each track their own origin branch. These settings reduce mistakes but cannot prevent an explicit push to another remote; inspect the destination.

## Protection policy

For main/develop/test/staging: require PRs, block force pushes and branch deletion, resolve review conversations, and apply to administrators where feasible. Do not require self-approval that the sole author cannot provide; request independent review when available. CodeRabbit supplements review.

Phase0 must record actual server-side enforcement in docs/implementation/phase-00.md. Missing protection is a tracked gap, not a configured safeguard. Phase1 adds required CI status checks after those checks exist and have run successfully. Do not require invented check names or empty passing workflows.

## Environments and recovery

Branches represent code history. Development, automated tests, candidate testing, staging, and demo configuration/data must be isolated separately. The documented assignment can run locally; a remote deployment is optional.

Tag accepted releases and record the exact commit and check evidence. Promote the same verified build/artifact when deploying; changes require re-verification. Code revert does not recover permanently deleted notes or automatically reverse destructive migrations; plan data backups/recovery independently.
