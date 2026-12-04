---
name: medflow-release
description: "Use before shipping MedFlow, checking regressions, changing PWA assets/service worker, or preparing a release."
---

# medflow-release

Inspect git status/diff, dist/index.html, dist/sw.js, dist/manifest.webmanifest, .github/workflows/pages.yml and tests/medflow.test.js. Main pushes deploy dist/ to GitHub Pages; do not push/merge/deploy without user authorization.
- Run node --check dist/app.js, node --check dist/sw.js and node tests/medflow.test.js. Do not invent npm build commands unless the repository now defines them.
- Review affected workflows: patient creation/edit/route, priorities, operation timer, inbox/archive, solo/team, offline/reconnect, authorization and legacy state normalization.
- When runtime shell assets change, inspect service-worker cache naming and asset/version consistency; ensure updates do not leave mixed incompatible assets. Do not clear localStorage or unsynced records to force an upgrade.
- Verify fresh install, upgrade from previous cached version, reload offline then reconnect, and production subpath URLs where possible. If DB changes exist, coordinate migration and client compatibility; never apply them automatically.
- Report exact commands and pass/fail, manual checks not run, changed files, deployment impact and rollback plan. No release-ready claim if critical checks fail or remain unverified.
