const { onDocumentUpdated } = require('firebase-functions/v2/firestore');
const { logger } = require('firebase-functions');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

initializeApp();
const db = getFirestore();

/**
 * Increment item_stats aggregates when a PDI transitions to completed.
 *
 * This runs server-side because the completer is usually the assigned
 * technician, whose client is not allowed to write item_stats (and should
 * not be — the counters feed the admin analytics dashboard). The admin
 * delete path still reverses these counters client-side in deletePDI().
 *
 * Idempotency: event delivery is at-least-once, and the trigger also fires
 * for every unrelated PDI update (progressSummary writes on each item
 * change), so we (a) act only on a not-completed -> completed transition and
 * (b) record the contribution inside the same transaction as the counter
 * writes, keyed by an itemStatsRecorded flag on the PDI doc. The flag update
 * re-fires this trigger, but that event sees before.status === 'completed'
 * and returns immediately.
 */
exports.onPdiCompleted = onDocumentUpdated('pdis/{pdiId}', async (event) => {
  const before = event.data.before.data();
  const after  = event.data.after.data();
  if (after.status !== 'completed' || before.status === 'completed') return;

  const pdiId  = event.params.pdiId;
  const pdiRef = event.data.after.ref;

  const itemsSnap = await pdiRef.collection('items').get();
  const items = itemsSnap.docs.map((d) => d.data());

  const evaluated = items.filter((i) => !i.isAccessory && i.result && i.result !== 'untested');
  const failedIds = new Set(
    items.filter((i) => !i.isAccessory && i.result === 'fail').map((i) => i.templateId),
  );
  const templateIds = [...new Set(evaluated.map((i) => i.templateId))];

  // A transaction holds at most 500 writes; templateIds tracks the template
  // size (~100). If a PDI ever exceeds this, skip and alert rather than
  // corrupt the counters with a partial write.
  if (templateIds.length > 450) {
    logger.error(`PDI ${pdiId}: ${templateIds.length} template ids exceeds transaction budget, stats skipped`);
    return;
  }

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(pdiRef);
    if (!snap.exists || snap.data().itemStatsRecorded) return;

    for (const templateId of templateIds) {
      const statRef = db.collection('item_stats').doc(`${templateId}_${after.manufacturer}`);
      tx.set(statRef, {
        templateId,
        manufacturer:   after.manufacturer,
        totalEvaluated: FieldValue.increment(1),
        totalFailed:    FieldValue.increment(failedIds.has(templateId) ? 1 : 0),
        lastUpdated:    FieldValue.serverTimestamp(),
      }, { merge: true });
    }
    tx.update(pdiRef, { itemStatsRecorded: true });
  });

  logger.info(`PDI ${pdiId}: recorded stats for ${templateIds.length} template ids (${failedIds.size} failed)`);
});
