// Emulator test for onPdiCompleted. Run from roa-pdi/ with:
//   firebase emulators:exec --only functions,firestore --project roa-rules-test "node functions/test/test.mjs"
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8182';
initializeApp({ projectId: 'roa-rules-test' });
const db = getFirestore();

let pass = 0, fail = 0;
function check(label, cond, detail = '') {
  if (cond) { console.log('PASS  ' + label); pass++; }
  else      { console.log('FAIL  ' + label + (detail ? '  →  ' + detail : '')); fail++; }
}

async function seedPdi(id, results) {
  await db.doc(`pdis/${id}`).set({
    repairOrderNumber: 'RO-' + id, manufacturer: 'ROAMER',
    status: 'in_progress', assignedTo: 'tech1',
  });
  for (const [templateId, result] of Object.entries(results)) {
    await db.doc(`pdis/${id}/items/item_${templateId}`).set({
      templateId, category: 'Exterior', sort: 1, isAccessory: false,
      result, note: null, assignedTo: 'tech1',
    });
  }
  // one accessory that must never count
  await db.doc(`pdis/${id}/items/acc1`).set({
    templateId: 'tAcc', category: 'Accessories', sort: 99, isAccessory: true,
    result: 'pass', note: null, assignedTo: 'tech1',
  });
}

async function statsFor(templateId) {
  const snap = await db.doc(`item_stats/${templateId}_ROAMER`).get();
  return snap.exists ? snap.data() : null;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitForFlag(pdiId, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const snap = await db.doc(`pdis/${pdiId}`).get();
    if (snap.data()?.itemStatsRecorded) return true;
    await wait(300);
  }
  return false;
}

// ── PDI 1: pass, fail, untested, null ────────────────────────────────────
await seedPdi('p1', { tA: 'pass', tB: 'fail', tC: 'untested', tD: null });
await db.doc('pdis/p1').update({ status: 'completed', completedAt: FieldValue.serverTimestamp() });
check('function ran and set itemStatsRecorded on p1', await waitForFlag('p1'));

let a = await statsFor('tA'), b = await statsFor('tB'), c = await statsFor('tC'), acc = await statsFor('tAcc');
check('tA (pass): evaluated=1 failed=0', a?.totalEvaluated === 1 && a?.totalFailed === 0, JSON.stringify(a));
check('tB (fail): evaluated=1 failed=1', b?.totalEvaluated === 1 && b?.totalFailed === 1, JSON.stringify(b));
check('tC (untested): no stats doc', c === null, JSON.stringify(c));
check('accessory: no stats doc', acc === null, JSON.stringify(acc));

// ── Idempotency: unrelated update to a completed PDI must not re-count ───
await db.doc('pdis/p1').update({ reportUrl: 'https://example.com/r.pdf' });
await wait(2500);
a = await statsFor('tA');
check('unrelated update does not re-count (tA still 1)', a?.totalEvaluated === 1, JSON.stringify(a));

// ── PDI 2: same manufacturer accumulates ─────────────────────────────────
await seedPdi('p2', { tA: 'fail', tB: 'pass' });
await db.doc('pdis/p2').update({ status: 'completed' });
check('function ran on p2', await waitForFlag('p2'));

a = await statsFor('tA'); b = await statsFor('tB');
check('tA accumulates: evaluated=2 failed=1', a?.totalEvaluated === 2 && a?.totalFailed === 1, JSON.stringify(a));
check('tB accumulates: evaluated=2 failed=1', b?.totalEvaluated === 2 && b?.totalFailed === 1, JSON.stringify(b));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
