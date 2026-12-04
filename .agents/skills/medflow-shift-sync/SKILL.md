---
name: medflow-shift-sync
description: "Use for solo/team mode, unexpected shared shifts, joining/leaving, offline sync, realtime, conflicts, patient ownership or account switching."
---

# medflow-shift-sync

Read dist/app.js and relevant supabase/migrations plus tests/medflow.test.js. Trace workMode, activeTeamShift, sameTeamSelection, restoreSelectedTeamShift, createTeamShift, joinTeamShift, exitTeamModeLocal, syncCloudState, syncSharedShift and pushSharedShift as relevant.
- Invariant: solo remains solo unless the user explicitly creates or joins a team, or restores a previously explicitly selected team for the same account. Login, reconnect, polling, rendering and personal sync must never create or silently select a shared shift.
- Separate personal state, team selection and team state; reject stale async results after account/mode/shift changes. Leaving a team must not destroy the personal shift or permit late responses to re-enter team mode.
- Preserve unsynced local edits and archived data; inspect versions, baseline and mergePatient/concurrentPatientChanges. Never resolve a conflict by blind last-write-wins or clearing storage.
- Verify retries are idempotent, subscriptions/timers cleaned up, and duplicate/out-of-order responses safe. Test offline edits, reconnect, reload, two clients, account switch, invite/join/leave, concurrent claim and stale callbacks using synthetic records.
- Add a failing regression before fixing a reproducible bug; run node tests/medflow.test.js. If two-client integration cannot run, report that explicitly.
