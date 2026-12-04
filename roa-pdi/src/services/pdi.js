import {
  collection, doc, updateDoc, getDoc, getDocs, deleteDoc, runTransaction,
  query, where, writeBatch, serverTimestamp, arrayUnion, arrayRemove, increment,
} from 'firebase/firestore';
import { ref, deleteObject } from 'firebase/storage';
import { db, storage } from '../firebase';

// ── Validation ────────────────────────────────────────────────────────────────

export async function isRONumberUnique(roNumber) {
  const q = query(
    collection(db, 'pdis'),
    where('repairOrderNumber', '==', roNumber.trim()),
  );
  const snap = await getDocs(q);
  return snap.empty;
}

// ── Create ────────────────────────────────────────────────────────────────────

/**
 * Create a new PDI and batch-write all template items as subcollection docs.
 * - techs is the full technician list [{ id, name }], primary first.
 *   techIds/techNames are the multi-tech source of truth; assignedTo and
 *   technicianName stay maintained (primary tech) for old clients, rules
 *   fast paths, and reports.
 * - progressSummary is denormalized on the PDI doc so the dashboard can
 *   show progress without loading any subcollection data.
 * - The PRIMARY tech's uid is denormalized onto each item for Firestore
 *   rules; a second tech authorizes via the rules' parent-PDI lookup.
 *
 * C3: Atomic creation — the PDI doc and all items are written in the same
 * batch(es). The PDI ref is pre-allocated with doc() so it can be included
 * in the first batch rather than created first with a separate addDoc() call.
 * If any batch fails the PDI document is never committed.
 */
export async function createPDI(
  { repairOrderNumber, manufacturer, techs, createdBy },
  templateItems,
) {
  const checklistTotal = templateItems.filter((i) => !i.isAccessory).length;
  const assignedTo = techs[0].id;

  // Pre-allocate the PDI ref — no Firestore call, just generates a local ID.
  const pdiRef = doc(collection(db, 'pdis'));

  const pdiData = {
    repairOrderNumber: repairOrderNumber.trim(),
    manufacturer,
    status:            'not_started',
    assignedTo,                       // primary tech (legacy shape, kept in sync)
    technicianName:    techs[0].name, // denormalized for dashboard display
    techIds:           techs.map((t) => t.id),
    techNames:         techs.map((t) => t.name),
    createdBy,
    createdAt:         serverTimestamp(),
    startedAt:         null,
    lastResumedAt:     null,
    completedAt:       null,
    timeElapsedSeconds: 0,
    // M5: statusHistory uses client ISO timestamp because serverTimestamp()
    // sentinels cannot be nested inside arrayUnion objects — known Firestore
    // limitation. Do not compare these against server-timestamp fields.
    statusHistory: [{
      status:    'not_started',
      changedAt: new Date().toISOString(),
      changedBy: createdBy,
    }],
    progressSummary: {                // denormalized for dashboard cards
      total:          checklistTotal,
      pass:           0,
      fail:           0,
      not_applicable: 0,
      untested:       0,
    },
    reportUrl:         null,
    internalReportUrl: null,
  };

  // First batch includes the PDI doc itself + the first chunk of items.
  // Subsequent batches (if > 489 items) contain only items.
  const BATCH_SIZE = 489; // 489 items + 1 PDI doc = 490, safely under the 500 limit
  let firstBatch = true;

  for (let i = 0; i < templateItems.length || firstBatch; i += BATCH_SIZE) {
    const batch = writeBatch(db);

    if (firstBatch) {
      batch.set(pdiRef, pdiData);
      firstBatch = false;
    }

    for (const item of templateItems.slice(i, i + BATCH_SIZE)) {
      const itemRef = doc(collection(db, 'pdis', pdiRef.id, 'items'));
      batch.set(itemRef, {
        templateId:  item.templateId ?? item.id,
        category:    item.category,
        subcategory: item.subcategory,
        itemText:    item.itemText,
        // Display-only Spanish variants ride along with the copy; English
        // stays canonical (grouping keys, reports, analytics).
        category_es:    item.category_es    ?? null,
        subcategory_es: item.subcategory_es ?? null,
        itemText_es:    item.itemText_es    ?? null,
        isAccessory: item.isAccessory,
        sort:        item.sort ?? 0,
        result:      null,
        note:        null,
        images:      [],
        assignedTo,                   // denormalized for Firestore security rules
        updatedAt:   null,
        updatedBy:   null,
      });
    }

    await batch.commit();
  }

  return pdiRef.id;
}

// ── Assignment ────────────────────────────────────────────────────────────────

/**
 * Replace a PDI's technician list (Admin / Service Writer only, enforced by
 * rules through the normal update path). techs = [{ id, name }], primary
 * first. If the primary changed, the denormalized uid on every item is
 * re-pointed so the rules' single-doc fast path keeps matching.
 */
export async function updateAssignedTechs(pdiId, techs) {
  const pdiRef = doc(db, 'pdis', pdiId);
  const snap   = await getDoc(pdiRef);
  if (!snap.exists()) throw new Error('PDI not found');
  const prevPrimary = snap.data().assignedTo;
  const primary     = techs[0];

  await updateDoc(pdiRef, {
    assignedTo:     primary.id,
    technicianName: primary.name,
    techIds:        techs.map((t) => t.id),
    techNames:      techs.map((t) => t.name),
  });

  if (prevPrimary !== primary.id) {
    const itemsSnap = await getDocs(collection(db, 'pdis', pdiId, 'items'));
    const BATCH_SIZE = 490;
    for (let i = 0; i < itemsSnap.docs.length; i += BATCH_SIZE) {
      const batch = writeBatch(db);
      for (const d of itemsSnap.docs.slice(i, i + BATCH_SIZE)) {
        batch.update(d.ref, { assignedTo: primary.id });
      }
      await batch.commit();
    }
  }
}

// ── Status transitions ────────────────────────────────────────────────────────

// Private helper — the 5 public transitions all share this shape, only
// differing in the target status and which timer fields they touch.
function setPDIStatus(pdiId, status, uid, extraFields = {}) {
  return updateDoc(doc(db, 'pdis', pdiId), {
    status,
    statusHistory: arrayUnion({
      status, changedAt: new Date().toISOString(), changedBy: uid,
    }),
    ...extraFields,
  });
}

export function startPDI(pdiId, uid) {
  const now = serverTimestamp();
  return setPDIStatus(pdiId, 'in_progress', uid, { startedAt: now, lastResumedAt: now });
}

export function pausePDI(pdiId, uid, currentElapsedSeconds) {
  return setPDIStatus(pdiId, 'paused', uid, { timeElapsedSeconds: currentElapsedSeconds });
}

export function resumePDI(pdiId, uid) {
  return setPDIStatus(pdiId, 'in_progress', uid, { lastResumedAt: serverTimestamp() });
}

export function completePDI(pdiId, uid, currentElapsedSeconds) {
  return setPDIStatus(pdiId, 'completed', uid, {
    completedAt:        serverTimestamp(),
    timeElapsedSeconds: currentElapsedSeconds,
  });
}

export function markUnableToComplete(pdiId, uid, currentElapsedSeconds) {
  return setPDIStatus(pdiId, 'unable_to_complete', uid, { timeElapsedSeconds: currentElapsedSeconds });
}

// ── Reports ───────────────────────────────────────────────────────────────────

/**
 * Persist the generated report download URLs onto the PDI document.
 * reportUrl = customer-facing report, internalReportUrl = internal report.
 * Called after both PDFs are uploaded to Storage.
 */
export function setReportUrls(pdiId, { reportUrl, internalReportUrl }, uid) {
  return updateDoc(doc(db, 'pdis', pdiId), {
    reportUrl,
    internalReportUrl,
    reportGeneratedAt: serverTimestamp(),
    reportGeneratedBy: uid,
  });
}

// ── Item updates ──────────────────────────────────────────────────────────────

/**
 * Update a checklist item's result using a transaction so the PDI's
 * progressSummary stays in sync without loading all items on the dashboard.
 * extraFields lets a caller persist related data (e.g. the required failure
 * note) in the same transaction as the result change.
 */
export async function updateItemResult(pdiId, itemId, newResult, uid, extraFields = {}) {
  const itemRef = doc(db, 'pdis', pdiId, 'items', itemId);
  const pdiRef  = doc(db, 'pdis', pdiId);

  await runTransaction(db, async (tx) => {
    const itemSnap = await tx.get(itemRef);

    // C4: abort if the item was deleted between read and write
    if (!itemSnap.exists()) throw new Error('Item not found');

    const oldResult   = itemSnap.data().result      ?? null;
    const isAccessory = itemSnap.data().isAccessory ?? false;

    tx.update(itemRef, {
      ...extraFields,
      result:    newResult,
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });

    // Only checklist items (not accessories) feed into progressSummary
    if (!isAccessory) {
      const summaryUpdate = {};
      if (oldResult) {
        summaryUpdate[`progressSummary.${oldResult}`] = increment(-1);
      }
      if (newResult) {
        summaryUpdate[`progressSummary.${newResult}`] = increment(1);
      }
      if (Object.keys(summaryUpdate).length) {
        tx.update(pdiRef, summaryUpdate);
      }
    }
  });
}

/**
 * progressSummary is a counter cache kept in sync by increments on every
 * result write. Increments drift if any write is ever lost or replayed
 * (flaky bay wifi, an old app version), and nothing corrects them — which
 * is how a PDI ends up claiming "79 of 78 evaluated". The PDI detail page
 * holds the full item list, so it calls this to overwrite the counters
 * with the truth whenever they disagree.
 *
 * Returns true when a repair was written.
 */
export async function reconcileProgressSummary(pdiId, items, current) {
  const counts = { total: 0, pass: 0, fail: 0, not_applicable: 0, untested: 0 };
  for (const item of items) {
    if (item.isAccessory) continue;
    counts.total++;
    const r = item.result;
    if (r === 'pass' || r === 'fail' || r === 'not_applicable' || r === 'untested') counts[r]++;
  }
  const cur = current ?? {};
  const dirty = Object.keys(counts).some((k) => (cur[k] ?? 0) !== counts[k]);
  if (!dirty) return false;
  await updateDoc(doc(db, 'pdis', pdiId), { progressSummary: counts });
  return true;
}

export async function updateItemNote(pdiId, itemId, note, uid) {
  await updateDoc(doc(db, 'pdis', pdiId, 'items', itemId), {
    note:      note.trim() || null,
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  });
}

export async function addImageToItem(pdiId, itemId, imageUrl, uid) {
  await updateDoc(doc(db, 'pdis', pdiId, 'items', itemId), {
    images:    arrayUnion(imageUrl),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  });
}

export async function removeImageFromItem(pdiId, itemId, imageUrl, uid) {
  await updateDoc(doc(db, 'pdis', pdiId, 'items', itemId), {
    images:    arrayRemove(imageUrl),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  });
}

// ── Item stats ────────────────────────────────────────────────────────────────

// Apply a signed delta to the item_stats aggregates for a PDI's evaluated
// checklist items. Completion increments (+1) happen server-side in the
// onPdiCompleted Cloud Function (functions/index.js), because technicians'
// clients cannot write item_stats. This helper remains only for the admin
// delete path (-1), which reverses a completed PDI's analytics contribution.
async function applyItemStatsDelta(items, manufacturer, sign) {
  const evaluated = items.filter((i) => !i.isAccessory && i.result && i.result !== 'untested');
  const failed    = items.filter((i) => !i.isAccessory && i.result === 'fail');
  const allTemplateIds = [...new Set(evaluated.map((i) => i.templateId))];

  const BATCH_SIZE = 490;
  for (let i = 0; i < allTemplateIds.length; i += BATCH_SIZE) {
    const batch = writeBatch(db);
    for (const templateId of allTemplateIds.slice(i, i + BATCH_SIZE)) {
      const statRef  = doc(db, 'item_stats', `${templateId}_${manufacturer}`);
      const isFailed = failed.some((f) => f.templateId === templateId);
      batch.set(statRef, {
        templateId,
        manufacturer,
        totalEvaluated: increment(sign),
        totalFailed:    increment(isFailed ? sign : 0),
        lastUpdated:    serverTimestamp(),
      }, { merge: true });
    }
    await batch.commit();
  }
}

// ── Delete ──────────────────────────────────────────────────────────────────

/**
 * Permanently delete a PDI: reverse its analytics contribution (completed PDIs
 * only), remove its photos and reports from Storage (best-effort), delete every
 * item in the subcollection, then delete the PDI document itself.
 *
 * Admin-only — enforced by Firestore security rules and the calling UI.
 * Storage failures never block the delete: a denied or already-missing object
 * must not strand the PDI document.
 */
export async function deletePDI(pdiId) {
  const pdiRef  = doc(db, 'pdis', pdiId);
  const pdiSnap = await getDoc(pdiRef);
  if (!pdiSnap.exists()) return;
  const pdi = pdiSnap.data();

  const itemsSnap = await getDocs(collection(db, 'pdis', pdiId, 'items'));
  const items = itemsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

  // 1. Reverse analytics — completion is the only path that incremented stats.
  if (pdi.status === 'completed') {
    await applyItemStatsDelta(items, pdi.manufacturer, -1);
  }

  // 2. Best-effort Storage cleanup (item photos + both report PDFs).
  const urls = [
    ...items.flatMap((i) => i.images || []),
    pdi.reportUrl,
    pdi.internalReportUrl,
  ].filter(Boolean);
  await Promise.allSettled(urls.map((url) => deleteObject(ref(storage, url))));

  // 3. Delete the items subcollection in batches, then the PDI doc.
  const BATCH_SIZE = 490;
  for (let i = 0; i < itemsSnap.docs.length; i += BATCH_SIZE) {
    const batch = writeBatch(db);
    for (const d of itemsSnap.docs.slice(i, i + BATCH_SIZE)) {
      batch.delete(d.ref);
    }
    await batch.commit();
  }
  await deleteDoc(pdiRef);
}
