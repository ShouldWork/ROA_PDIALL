# ROA PDI App — Handoff Document

**Last updated:** 2026-08-20
**Repo root:** `roa_pdiall/` · **App root:** `roa_pdiall/roa-pdi/`
**Hosting:** https://roa-shop-manager.web.app (Firebase project `roa-delivery`, SHARED with other ROA apps)

## What this is

Digital Pre-Delivery Inspection tool for the service shop. Service writers
create a PDI against a repair order and manufacturer (PAUSE / MDC); the
template stamps in the checklist; the assigned technician works it on a
phone in the bay (pass / fail / N/A, photos as warranty evidence, required
note + photo on every fail); admins manage the template, users, and the
failure-rate analytics. PDF reports (customer + internal) generate
client-side and upload to Storage.

## Tech

React 19 + Vite 8 + MUI 7 (JavaScript), react-i18next, Firebase (Firestore,
Auth locked to rvsofamerica.com, Storage), @react-pdf/renderer, recharts.
One Cloud Function (`functions/`, codebase `pdi`): `onPdiCompleted` records
item_stats server-side on completion (idempotent via `itemStatsRecorded`).

## Current state (all deployed)

- **Design**: "Trailhead" system shared with the ROA integration dashboard —
  warm neutrals, steel-blue operator accent, Rajdhani/JetBrains Mono,
  official ROA badge (`src/components/BrandMark.jsx`). See PRODUCT.md for
  the full visual language; the old amber-industrial look is retired.
- **Bilingual**: full UI in English + Latin American Spanish (toggle in the
  user menu, per-device). Checklist items carry `itemText_es` /
  `category_es` / `subcategory_es` (display-only; English canonical).
  Seeded 2026-08-20 by `scripts/seedSpanishTemplate.mjs`; translations are
  machine-authored and PENDING BILINGUAL REVIEW — fix any line in the
  Template editor's Spanish field.
- **Dashboard**: stat spine (clickable, includes fails count), status-tinted
  card grid grouped by state, filter dropdown, search with `/` shortcut.
- **PDI detail**: phones keep the continuous glove-first list (jump bar,
  bottom-sheet picker, Remaining chip). Desks get a multi-column masonry of
  collapsible section cards, result filter + sort selects (an active filter
  combines matches into one card), floating square report buttons, pass
  rate in the header. Progress counters self-heal on open
  (`reconcileProgressSummary` in services/pdi.js).
- **Suggestions**: technicians pick category/subcategory from dropdowns
  (localized labels, English values); admins Approve / Modify & Approve /
  Reject. Items created via approval have no Spanish text until an admin
  adds it.
- **Analytics**: stat spine, sortable table, row click deep-links to the
  Template editor (`/template?edit=<templateId>`).
- **Template**: cross-category search, "missing Spanish" chip + per-item
  badges, Spanish field in the item editor.

## Environment and workflows

- `npm run dev` (add `-- --host` to expose on the LAN), `npx eslint <paths>`,
  `npm run build`, deploy with `firebase deploy --only hosting` (add
  `,functions` when `functions/` changed).
- Admin scripts (need `gcloud auth application-default login`):
  `scripts/dumpTemplate.mjs`, `scripts/fixTemplateText.mjs`,
  `scripts/seedSpanishTemplate.mjs` — all dry-run by default, `--apply` to
  write.
- Firestore/Storage RULES ARE NOT MANAGED IN THIS REPO (shared project;
  a reference copy + emulator tests live in `.rules-test/`). Storage caps
  report PDFs at 5 MB — report photos are downscaled to 1200px JPEG before
  embedding for exactly that reason. Bucket CORS is applied from
  `roa-pdi/cors.json` via `gsutil cors set`.

## Open items

1. Bilingual review of the 107 seeded Spanish checklist translations.
2. LAN review access (2026-08-20) is still open: Windows Firewall rule
   "Vite dev 5174", authorized domain `10.1.10.99` in Firebase Auth, and
   `http://10.1.10.99:5174` in cors.json — remove all three when desk
   review ends.
3. A "Test" PDI (RO "Test") created during review should be deleted from
   its detail page.
4. firebase-functions is 6.6.0; v7 upgrade parked (none of the v7.0.0
   breaking changes touch this codebase; run `functions/test` then deploy
   functions when picking it up).
5. Language preference is per-device only; profile-level sync needs the
   shared project's Firestore rules to allow a `language` self-update.
