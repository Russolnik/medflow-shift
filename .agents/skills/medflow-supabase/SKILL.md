---
name: medflow-supabase
description: "Use for MedFlow database migrations, Auth, RLS, RPCs, shared shift membership, grants or Realtime configuration."
---

# medflow-supabase

Read supabase/README.md and migrations 001 through the latest, then matching calls in dist/app.js. Verify current Supabase docs for API changes.
- Map personal state ownership, shared-shift membership and owner/orderly/nurse permissions from actual policies and RPCs. Do not rely on UI checks for authorization.
- Enforce auth.uid(), membership and allowed actions at the database boundary. Review USING/WITH CHECK, grants, RPC EXECUTE, search_path and SECURITY DEFINER functions; prefer invoker unless privilege elevation is justified. Never weaken RLS to fix errors.
- Use only publishable credentials in browser code. Never expose secrets, session tokens or real patient records in logs, examples, screenshots or tests.
- Add a new migration following the repository convention; do not rewrite applied migrations. Test locally/staging with synthetic users and records: anonymous denied, nonmember denied, member allowed only intended actions, revoked membership denied, cross-account isolation and concurrent patient takeover.
- Do not execute production migrations or destructive SQL without explicit authorization. Report migration order, verification and recovery strategy; distinguish local tests from live validation.
