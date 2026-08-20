# ROA PDI — working notes

Pre-delivery inspection app for the RVs of America service shop.
Read `PRODUCT.md` before any design work (register, visual language,
bilingual rules). `../Documents/HANDOFF.md` has current state + open items.

## Commands

- `npm run dev` — Vite dev server (`-- --host` to expose on the LAN)
- `npx eslint <paths>` — lint (repo-wide `npm run lint` = `eslint .`)
- `npm run build` — production build (also the pre-deploy check)
- `firebase deploy --only hosting` — deploy (add `,functions` only when
  `functions/` changed)
- Admin data scripts in `scripts/` need
  `gcloud auth application-default login`; all are dry-run by default,
  `--apply` writes.

## Architecture in one breath

React 19 + Vite + MUI 7 (plain JS). Firebase project `roa-delivery` is
SHARED with other ROA apps — Firestore/Storage rules are NOT managed here
(reference copy in `../.rules-test/`). Roles: admin / service_writer /
technician (phone-first; sees only their PDIs). Theme tokens + `railColors`
+ `DISPLAY_FONT`/`MONO_FONT`/`FADE_RISE` in `src/theme/index.js`. i18n
dictionaries in `src/i18n/index.js`. PDI items are COPIES of template items
made at creation (`createPDI`), so template edits never touch existing PDIs.
Reports render client-side (`src/reports/`) and upload to Storage.

## Rules that bite

- **English is canonical.** `itemText_es`/`category_es`/`subcategory_es`
  are display-only (`src/utils/localized.js`); grouping keys, analytics,
  and PDFs use base fields. Every new UI string gets en + es entries.
- **Never trust progressSummary arithmetic** — it is a drifting counter
  cache; `reconcileProgressSummary` self-heals it on PDI open. Don't add
  new increment paths without a matching reconcile field.
- **Storage rules cap report PDFs at 5 MB** — report photos are downscaled
  to 1200px JPEG in `services/reports.js` before embedding. Bucket CORS
  comes from `cors.json` (`gsutil cors set`).
- **`position: sticky` breaks** under any `overflow: auto` ancestor that
  doesn't actually scroll — the mobile shell deliberately has none.
- **ESLint quirk**: no `jsx-uses-vars`, so components destructured from
  props must be assigned to a capitalized const (`const NavIcon = x.Icon`),
  and `react-hooks/set-state-in-effect` forbids sync setState in effects.
- **Mobile is sacred**: technician surfaces (xs/sm) are field-verified;
  desk-only changes gate on `useMediaQuery(breakpoints.up('md'))`.
- **Fail requires evidence**: marking fail goes through `FailDialog`
  (note + ≥1 photo) — never write `result: 'fail'` around it.
- Deleting a PDI is admin-only, detail-page-only, and reverses its
  analytics contribution; `onPdiCompleted` (Cloud Function) records them.
