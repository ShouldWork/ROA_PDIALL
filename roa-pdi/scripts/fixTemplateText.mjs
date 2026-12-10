/**
 * fixTemplateText.mjs
 *
 * One-time cleanup of pdi_template_items text: backslash separators become
 * slashes, and known typos are corrected. These strings print on internal
 * and customer-adjacent PDI reports, so they need to be right at the source.
 *
 * Existing PDIs are NOT touched: items are copied onto a PDI at creation
 * time, so this cleanup only affects PDIs created after it runs.
 *
 * Usage:
 *   node scripts/fixTemplateText.mjs            # dry run: prints the diff, writes nothing
 *   node scripts/fixTemplateText.mjs --apply    # writes the fixes
 *
 * Requires application-default credentials (gcloud auth application-default
 * login) or GOOGLE_APPLICATION_CREDENTIALS, same as seedTemplate.mjs.
 */

import admin from 'firebase-admin';

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'roa-delivery';
const APPLY = process.argv.includes('--apply');

admin.initializeApp({
  credential: admin.credential.applicationDefault(),
  projectId: PROJECT_ID,
});
const db = admin.firestore();

// Word-level corrections. Case-sensitive on purpose: these are the exact
// misspellings present in the data, and blind case-insensitive replacement
// risks mangling words we have not seen.
const TYPOS = [
  [/\bChasis\b/g,      'Chassis'],
  [/\bfuncation\b/g,   'function'],
  [/\bcorreclty\b/g,   'correctly'],
  [/\bKichen\b/g,      'Kitchen'],
  [/\bAxels\b/g,       'Axles'],
  [/\bnlemishes\b/g,   'blemishes'],
  [/\bApplicance\b/g,  'Appliance'],
  [/\bVaccuum\b/g,     'Vacuum'],
  [/\bLatchs\b/g,      'Latches'],
  [/\bPropone\b/g,     'Propane'],
];

// The CSV import left "\" where "/" was meant ("installed\secured properly").
function cleanText(value) {
  if (typeof value !== 'string' || value.length === 0) return value;
  let out = value.replace(/\\/g, '/');
  for (const [pattern, replacement] of TYPOS) out = out.replace(pattern, replacement);
  return out;
}

const FIELDS = ['itemText', 'category', 'subcategory', 'location'];

const snap = await db.collection('pdi_template_items').get();
let changed = 0;

for (const doc of snap.docs) {
  const data = doc.data();
  const updates = {};
  for (const field of FIELDS) {
    const cleaned = cleanText(data[field]);
    if (cleaned !== data[field]) updates[field] = cleaned;
  }
  if (Object.keys(updates).length === 0) continue;

  changed++;
  console.log(`\n${doc.id}`);
  for (const [field, after] of Object.entries(updates)) {
    console.log(`  ${field}:`);
    console.log(`    - ${data[field]}`);
    console.log(`    + ${after}`);
  }
  if (APPLY) {
    await doc.ref.update({
      ...updates,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedBy: 'fixTemplateText.mjs',
    });
  }
}

console.log(`\n${changed} of ${snap.size} template items ${APPLY ? 'updated' : 'need fixes (dry run, nothing written)'}.`);
