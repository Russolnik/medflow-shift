---
name: medflow-ui-ux
description: "Use for MedFlow screens, patient cards, forms, navigation, mobile usability, visual design or accessibility."
---

# medflow-ui-ux

Inspect dist/index.html, dist/styles.css, relevant view functions in dist/app.js and existing SVG icons. Preserve the current visual system unless redesign is requested.
- Optimize for a busy orderly using a phone: prominent current task, room, destination, transport, priority, next action; minimize taps and typing. Keep Russian labels concise and consistent.
- Make urgent/operation/waiting/completed states distinguishable without color alone. Use readable contrast, accessible names, visible focus and comfortable touch targets (aim for 44 CSS px).
- Preserve form drafts and scroll/focus during sync; avoid accidental destructive actions. Make offline, syncing, conflict and solo/team mode explicit without misleading success states.
- Escape user-controlled strings with the existing escaping approach; never use real patient information in mockups. Do not infer clinical urgency from appearance or medical data.
- Verify narrow mobile widths, keyboard, long labels, empty/loading/error states, offline, team role restrictions and existing actions. Run existing tests and inspect rendered UI where available; report untested scenarios.
