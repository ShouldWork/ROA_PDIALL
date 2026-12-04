/**
 * backfillTechIds.mjs
 *
 * One-time backfill for the multi-technician rollout: every PDI that has no
 * techIds gets techIds = [assignedTo] and techNames = [technicianName], so
 * the technician dashboard's array-contains query keeps returning the PDIs
 * created before the rollout. PDIs that already carry techIds are skipped,
 * so the script is safe to re-run.
 *
 * Usage:
 *   node scripts/backfillTechIds.mjs            # dry run — prints what would change
 *   node scripts/backfillTechIds.mjs --apply    # writes
 *
 * Requires gcloud auth application-default login (same as the other scripts).
 */

import admin from 'firebase-admin';

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'roa-delivery';
const APPLY = process.argv.includes('--apply');

admin.initializeApp({
  credential: admin.credential.applicationDefault(),
  projectId: PROJECT_ID,
});
const db = admin.firestore();

const snap = await db.collection('pdis').get();
let updated = 0, skipped = 0;

let batch = db.batch();
let inBatch = 0;

for (const d of snap.docs) {
  const data = d.data();
  if (Array.isArray(data.techIds) && data.techIds.length) { skipped++; continue; }
  if (!data.assignedTo) {
    console.log(`SKIP  ${d.id}  (${data.repairOrderNumber ?? '?'}) — no assignedTo`);
    skipped++;
    continue;
  }
  const techIds   = [data.assignedTo];
  const techNames = [data.technicianName ?? ''];
  console.log(`${APPLY ? 'WRITE' : 'DRY  '} ${d.id}  (${data.repairOrderNumber ?? '?'}) → techIds=[${techIds}] techNames=[${techNames}]`);
  if (APPLY) {
    batch.update(d.ref, { techIds, techNames });
    if (++inBatch >= 490) {
      await batch.commit();
      batch = db.batch();
      inBatch = 0;
    }
  }
  updated++;
}
if (APPLY && inBatch) await batch.commit();

console.log(`\n${snap.size} PDIs — ${updated} ${APPLY ? 'updated' : 'would be updated'}, ${skipped} already migrated or skipped.`);
if (!APPLY) console.log('Dry run only. Re-run with --apply to write.');
