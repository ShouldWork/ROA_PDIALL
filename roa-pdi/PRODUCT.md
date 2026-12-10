# ROA PDI

A pre-delivery inspection tool for the RVs of America service shop. Technicians work through manufacturer-specific checklists on each new RV before it goes to the customer. Service writers open the inspection, assign it, and track completion. Admins maintain the master checklist and watch the failure data to spot recurring manufacturing defects.

## Register

product

This is a working tool, not a marketing surface. The design serves the inspection workflow; it does not advertise the company.

## Users

Three roles, each using the app in a meaningfully different physical context:

- **Technicians.** On a phone or a 7-inch tablet, in a service bay, often with greasy hands or gloves, often with the RV's interior lights as the only good light source. They work one continuous checklist top to bottom, recording pass / fail / not-applicable per line and attaching photos of damage. Speed and tap-target size matter more than density. They only see PDIs assigned to them, and they never see the Office pages.
- **Service writers.** At a desk, on a laptop, in a busy shop office. They open new PDIs when a unit arrives, assign the right tech, monitor progress, and produce the final report when the inspection is done. Density and keyboard speed matter; they do this dozens of times a week.
- **Admins.** Same desk environment. They tune the master checklist, approve technician-suggested items, manage user access, and read the analytics page to find checklist items that fail often per manufacturer (a quality-control feedback loop back to PAUSE and MDC).

Everybody is internal. Everybody signs in with `@rvsofamerica.com` Google accounts. Nobody is a guest, a customer, or a casual visitor.

## Manufacturers

The shop currently sells two RV brands: **PAUSE** and **MDC**. Each PDI is tagged to one of them, and the master checklist is filtered per manufacturer. The analytics page surfaces failure rates per manufacturer so the shop can hold the builders accountable. Color treatment differs per manufacturer (PAUSE blue, MDC green) and lives in `utils/manufacturers.js`; do not repaint without reason.

## Brand and tone

- **ROA** is the parent: RVs of America. Trade business, family-run feel, not a tech company.
- **Tone:** plain, terse, trade-professional. The technician opening the app at 7 AM does not want greetings, gradients, or "Welcome back!" hero sections. Labels read like a clipboard, not a marketing site. Empty states say what to do, not how nice the app is.
- **Voice:** active, present-tense, second-person where it makes sense ("Pick a manufacturer," "No PDIs assigned to you yet"). Never "We" speaking on behalf of the app. Never apologies for empty states.
- **No emoji in product copy.** Status is communicated by chip color, position, and weight, not by symbols.

## Language

The app is bilingual: English and neutral Latin American Spanish (es-419,
with Peruvian shop vocabulary), because most technicians are native Spanish
speakers. The toggle lives in the user menu and persists per device.

- **UI chrome** is fully translated via react-i18next (`src/i18n/index.js`).
  Every user-facing string added to the app gets both languages.
- **Checklist content** is data: template items carry display-only
  `itemText_es` / `category_es` / `subcategory_es` fields, copied onto PDI
  items at creation, edited in the Template page's Spanish field. Missing
  translations fall back to English and are flagged in the Template list.
- **English stays canonical** everywhere it is load-bearing: grouping keys,
  analytics, and both PDF reports always use the base fields.
- Technician-written notes stay in whatever language they were written.

## Visual language: Trailhead (adopted 2026-08-20)

The app shares one design language with the other ROA internal tools (the
integration dashboard calls it "Trailhead"), adapted here for the shop with
the status-grouped, glove-first patterns of the "Bay Board" direction. The
first-generation look (always-dark nav, amber accent, near-square flat
cards) is retired; do not reintroduce it. Tokens live in `src/theme/index.js`.

- **Surfaces:** warm tinted neutrals, never pure white or black. Light:
  page `#F7F5F1`, paper `#FDFCFA`, deep `#EFECE6`. Dark: the same hue
  family taken down (`#191713` / `#211E19` / `#2A2620`), not inverted gray.
  Depth is a tonal step plus a 1px border; resting surfaces carry no
  shadow. Corner radius 6 (controls) to 8 (cards).
- **One accent, one meaning:** steel-blue operator `#3D6B8E` (light) /
  `#7FA7C9` (dark) carries actions, active navigation, selection, and
  focus. Nothing else. The accent is never a status color and a status
  color is never the accent.
- **Status is its own axis:** pass green `#3C8A49`, fail red `#C25450`,
  paused slate, warning ochre (semantic warnings only). Status colors are
  calm, carried with shape and label, and consistent on every surface:
  chips, split progress bars, report PDFs.
- **Type:** Inter for UI. Rajdhani (600/700) is the display face for RO
  numbers and section labels, tying the app to the ROA report typography.
  JetBrains Mono for every count, fraction, and timer; numbers that sit
  near other numbers are always mono. Labels use tracking, not shouting.
- **Brand:** the official ROA Primary Badge (exact SVGs in `public/`,
  black variant on light, white on dark, never recolored or filtered)
  rendered through `src/components/BrandMark.jsx`, with the product name
  beside it in UI type so it never reads as part of the logo.
- **Honest meters:** progress bars split pass (green) and fail (red) over
  a neutral track. A track must never be a tint of the fill (an empty bar
  that looks full), and a pass rate is never shown before anything has
  been evaluated.
- **Structure over chrome:** the dashboard is a stat spine (one hairline
  row of mono numbers, never a row of identical KPI cards; stats click to
  filter) above a queue of status-tinted cards grouped by state (In the
  bay / Waiting to start / Finished), with filters in one dropdown. On
  phones the PDI checklist is one continuous list with a sticky jump bar,
  bottom-sheet section picker, and Remaining filter; on desks it is a
  multi-column masonry of collapsible section cards (blue-tinted headers,
  divider rows) with result filter and sort selects, and an active filter
  combines matches into a single card. Reports on completed PDIs are
  floating square icon buttons, not a panel.
- **Motion is feedback:** 150–250ms ease-out, opacity/transform/color
  only, honoring prefers-reduced-motion. Containers fade-rise when a
  filter swaps their contents; status tints ease when state changes live.
- **Glove-first controls:** on the technician surfaces, primary actions
  are two large Pass/Fail buttons (52px+ targets, stacked on phones,
  side by side from 600px). Untested is the cleared default state, not a
  button; tapping the active result clears it. N/A is small and secondary.
- **Destructive actions live on detail pages,** behind role checks and a
  confirmation, never as exposed icons on list rows.
- **No side-stripes:** never use a colored left/right border as a status
  accent on cards or rows. Use status marks, chips, and tinted fills.

## Strategic principles

1. **Phone-first for technicians, desk-first for everyone else.** The bottom-nav mobile shell is not a fallback; it is the primary form factor for the role that matters most. Any new feature must work on a phone in portrait before it ships.
2. **Density is a virtue at the desk, a liability in the bay.** Tables and dashboards should pack information for the service writer. Inspection items, item cards, and image-upload affordances stay large and loose for the technician.
3. **Status is the first thing the eye finds.** PDI state (`not_started`, `in_progress`, `paused`, `completed`, `unable_to_complete`) and item result (`pass`, `fail`, `n/a`, `untested`) are the two most important pieces of data in the app. They are treated with consistent color, shape, and typography across every surface, and on the dashboard, state is the structure itself.
4. **Photos are evidence, not decoration.** When a technician attaches an image to a failed item, that image is a record for warranty claims. Failing an item requires a note and at least one photo. Images must be easy to capture, easy to remove if wrong, easy to view full-size, and never compressed past usefulness (reports embed them at 1200px).
5. **The tool stays out of the way.** No nudges, no streaks, no "great job!" toasts. The reward for finishing a PDI is that it is finished.

## Anti-references

What this should explicitly **not** look like, and why:

- **The retired first-generation look.** Always-dark navigation, amber as brand-plus-warning-plus-progress, near-square corners, exposed delete icons on list rows, four identical KPI cards, category tabs. Replaced 2026-08-20; do not drift back.
- **Generic SaaS dashboards** (Linear, Vercel, Stripe lookalikes). Wrong audience. The technician is not a designer. We can borrow craft from these references but must avoid the reflex of "another tasteful B2B tool."
- **Dealer management systems** (CDK, Reynolds & Reynolds, Tekion). The opposite trap: dense, ugly, modal-heavy, 1998-era forms. We are reacting against this lineage, not joining it.
- **Garage / automotive cliché aesthetics.** No carbon fiber. No brushed metal gradients. No chrome. No checkered flags. No tachometer-gauge progress widgets.
- **Touch-screen kiosk apps.** Oversized round buttons, cartoony icons, big bold-color cards. We are glove-friendly, not toddler-friendly.
- **The hero-metric template.** Big number, supporting stats, gradient accent. The stat spine exists precisely to prevent this regression.

## Out of scope for design decisions

- The Firebase auth domain restriction (`@rvsofamerica.com`) is a security choice, not a design one. Do not redesign around onboarding flows for outside users without an explicit product change first.
- The role permission model is fixed (admin / service_writer / technician). Do not invent a fourth role surface.
- The Firebase project (`roa-delivery`) and its Storage bucket are shared with other ROA apps. Storage rules cover every app's paths in one file; report PDFs are capped at 5 MB by rule, which is why report photos are downscaled before embedding.
