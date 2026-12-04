---
name: medflow-debugger
description: "Use for bug reports, intermittent failures, unexpected UI/state changes, regressions or repeated failed fixes."
---

# medflow-debugger

1. Record expected vs actual behavior and identify a reproducible path; inspect git status/diff and recent relevant changes without reverting user edits.
2. Follow the event handler through state mutation, persistence, async effects and render. For team/sync issues also use medflow-shift-sync; for security use medflow-supabase.
3. Build a minimal synthetic reproduction in tests/medflow.test.js using the existing VM sandbox and __MEDFLOW_TEST__ interface. Use deterministic time/IDs when helpful; do not log patient details, tokens or secrets.
4. Prove the cause with code evidence or a failing test. Fix the smallest responsible boundary, not symptoms with arbitrary timeouts or resets. If evidence is insufficient, label hypotheses and specify missing observations.
5. Run node tests/medflow.test.js and relevant manual checks. Report cause, changed files, test evidence and residual risks. Never claim a fix is verified when only static inspection was possible.
