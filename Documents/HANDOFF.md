# ROA PDI App — Handoff Document

**Last updated:** 2026-06-29
**Prepared for:** continuing work in Claude Terminal (Claude Code CLI)
**Repo root:** `roa_pdiall/`
**App root:** `roa_pdiall/roa-pdi/`

---

## 1. What this project is

The ROA PDI app is the digital Pre-Delivery Inspection tool for the service shop. A Sales Coach or Admin creates a PDI tied to a repair order number and manufacturer, the system stamps it with a template of inspection items, and the assigned technician works through the checklist (phone or tablet), marking each item pass, fail, not applicable, or untested, and attaching photos. PDIs move through a lifecycle: not started, in progress, paused, completed, or unable to complete, with elapsed time tracked per inspection.

### Tech stack
- React 19 + Vite 8, Material UI 7, React Router 7
- Firebase: Firestore (database), Auth (Google, locked to rvsofamerica.com), Storage (photos and now reports)
- `@react-pdf/renderer` for report generation
- `recharts` for analytics (installed, not yet used)
- PWA, mobile-first, installable

### Roles
- `admin` — full access, user management, template editor, analytics
- `service_writer` (Sales Coach) — create PDIs, edit, template editor
- `technician` — work assigned PDIs

New users land inactive until an admin activates them (the Pending page).

---

## 2. Current status

### Built and working
- Auth and role system, domain-locked, with live profile updates and pending-user activation
- Dashboard with stats, search, status and manufacturer filters
- New PDI creation (debounced RO-number uniqueness check, template seeding, atomic batch writes)
- PDI Detail checklist: category tabs, pass/fail/NA per item, image upload, status lifecycle with timer, accessory checklist, suggest-item flow
- User management table for admins
- A 14-issue performance and mobile code review, all resolved (see `CODE_REVIEW_LOG.md`)

### Just added (2026-06-29): PDF report generation
This is the first major feature addition. Both report variants are built.

New files under `roa-pdi/src/reports/`:
- `fonts.js` — registers brand fonts (Rajdhani + DM Sans) and exposes the grayscale palette. Fonts are bundled locally as static TTFs in `src/assets/fonts/` so generation never depends on a live network fetch.
- `roaWordmark.js` — the official ROA / RVS OF AMERICA wordmark path, extracted verbatim from the brand asset file (not hand-traced).
- `ReportLogo.jsx` — renders the wordmark through react-pdf SVG primitives.
- `reportModel.js` — shapes a PDI plus items into report data, reusing the same progress and grouping logic the live app uses.
- `InternalReport.jsx` — plain, color-coded for the shop. Flagged items first (with photos), full checklist by category, accessories, timing, pass rate.
- `CustomerReport.jsx` — brand-styled per ROA standards: grayscale only, Rajdhani headlines, DM Sans body, the wordmark, and ROA vocabulary (Roamer, Experience Center, Sales Coach). Leads with the Roamer's road ahead, stays honest about flagged items.

Wiring:
- `src/services/reports.js` — generates both PDFs, uploads to Storage at `pdi_reports/{pdiId}/`, writes `reportUrl` and `internalReportUrl` back to the PDI.
- `src/services/pdi.js` — added `setReportUrls` (also writes `reportGeneratedAt` and `reportGeneratedBy`).
- `src/pages/PDI/components/ReportPanel.jsx` — UI shown on completed PDIs. Admins, Sales Coaches, and the assigned technician can generate or regenerate. View links swap in automatically through the live listener.
- `src/pages/PDI/PDIDetail.jsx` — renders the ReportPanel.

### Verification done
- ESLint passes clean on all new and changed files.
- The full report module graph bundles with esbuild (`npx esbuild src/services/reports.js --bundle --packages=external --loader:.ttf=dataurl`), confirming imports and syntax are sound.

---

## 3. Important constraints and gotchas

### Build and run environment (read first)
`vite build` and `vite dev` currently CANNOT run on this machine. Vite 8 / rolldown requires Node.js 20.19+ or 22.12+, and the machine is on Node 20.12.2. The Vite CLI crashes in its own `styleText` call before it compiles anything. This is a pre-existing environment issue, not a code problem.

To work around it for code checks without upgrading Node:
- Syntax and lint: `npx eslint <paths>`
- Import resolution and bundling: `npx esbuild <entry> --bundle --packages=external --loader:.ttf=dataurl --jsx=automatic --outfile=<tmp>`

To actually run the app and generate a real PDF, upgrade Node to 20.19+ or 22.12+ first.

### Not yet runtime-verified
Because the app cannot run here, these report behaviors need a real browser test:
1. The wordmark SVG path rendering inside react-pdf
2. Font embedding and weight selection
3. Remote Firebase image loading inside the internal report (a failed image load will reject the whole PDF render)
4. End-to-end PDF generation and Storage upload

---

## 4. Open gaps and follow-ups (prioritized)

1. **Firebase rules are not in the repo at all.** No `firestore.rules`, `storage.rules`, `firebase.json`, or `.firebaserc` is version-controlled. The code is carefully built around security rules (the `assignedTo` denormalization in `pdi.js` exists to satisfy them), so the rules live in the Firebase console but are untracked. This is both a deployment risk and a blocker for the reports feature: the new `pdi_reports/` Storage path needs an authenticated-write rule (same pattern as the existing `pdi_images/` path) or report generation will fail with a permissions error.

2. **Run a real report generation test** once Node is upgraded and the storage rule is in place. Generate on a completed PDI, open both PDFs, confirm the wordmark, fonts, and photos render.

3. **Analytics page is a scaffold.** `src/pages/Admin/Analytics.jsx` just says "Phase 5." Meanwhile `updateItemStats` already collects failure rates per item per manufacturer into an `item_stats` collection, and `recharts` is installed. The data pipeline exists with nothing consuming it.

4. **No tests, no CLAUDE.md.** No test runner is configured and there are no app tests. There is no CLAUDE.md to orient future sessions.

5. **Small bug:** `package.json` has a phantom dependency `"22": "^0.0.0"`, almost certainly a fat-fingered install. Harmless but should be removed.

---

## 5. Suggested next steps for the Terminal session

1. Upgrade Node to 20.19+ or 22.12+, then `npm install` and confirm `npm run build` and `npm run dev` both work.
2. Add the `pdi_reports/` Storage rule and bring all Firebase rules into the repo (`firestore.rules`, `storage.rules`, `firebase.json`). This closes the biggest risk and unblocks reports.
3. Generate reports on a completed PDI and verify the output in a browser.
4. Remove the phantom `"22"` dependency from `package.json`.
5. Then pick up Analytics (Phase 5) using the existing `item_stats` data, and start a test setup plus a CLAUDE.md.

---

## 6. Key file map

```
roa_pdiall/
  CODE_REVIEW_LOG.md            # prior 14-issue review, all resolved
  PDI_LIST_ALL.csv              # master template items (seed source)
  Documents/HANDOFF.md          # this file
  roa-pdi/
    package.json                # note phantom "22" dep to remove
    src/
      firebase.js               # Firebase init (env-driven)
      contexts/AuthContext.jsx  # auth + roles
      services/
        pdi.js                  # PDI CRUD, status, setReportUrls
        template.js             # template items + grouping
        reports.js              # NEW: generate + upload + persist reports
        imageUpload.js          # photo uploads to pdi_images/
      reports/                  # NEW: all report generation
        fonts.js
        roaWordmark.js
        ReportLogo.jsx
        reportModel.js
        InternalReport.jsx
        CustomerReport.jsx
      assets/fonts/             # NEW: bundled Rajdhani + DM Sans TTFs
      pages/
        Dashboard/index.jsx
        PDI/NewPDI.jsx
        PDI/PDIDetail.jsx       # renders ReportPanel when completed
        PDI/components/ReportPanel.jsx   # NEW
        Template/index.jsx
        Admin/Users.jsx
        Admin/Analytics.jsx     # scaffold only (Phase 5)
```
