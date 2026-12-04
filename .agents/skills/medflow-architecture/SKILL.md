---
name: medflow-architecture
description: "Use for changes to patient routes, priorities, task lifecycle, timers, archives, or application state in MedFlow."
---

# medflow-architecture

Read dist/app.js, tests/medflow.test.js and applicable AGENTS.md first. This repository currently ships plain JavaScript, HTML and CSS from dist/; do not assume React, a package manager or a build pipeline.
1. Trace the existing state transition, persistence and render paths before editing. Identify the authoritative state and preserve stable IDs.
2. Use currentStep, completeCurrentStep, syncPatientPriority, score and normalizeState as entry points when relevant; verify their current contracts.
3. Preserve waiting/active/in_progress/done/cancelled semantics, operation handoffs, urgent/pinned priority rules and history. Treat workflow priorities as logistical, not clinical triage. Do not silently change established behavior.
4. Keep old stored states readable, preserve custom directions/settings and archives; add a migration regression when schema changes.
5. Prefer a small change in existing architecture. Add assertions to tests/medflow.test.js and run node tests/medflow.test.js. Explain affected state transitions and compatibility.
