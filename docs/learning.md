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
