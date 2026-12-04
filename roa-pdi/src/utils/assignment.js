/**
 * Multi-technician assignment helpers.
 *
 * After the multi-tech rollout, techIds / techNames (primary tech first) are
 * the source of truth on a PDI. assignedTo / technicianName stay maintained
 * (always the primary tech) so old clients, Firestore rules fast paths, and
 * previously generated reports keep working. PDIs created before the rollout
 * may have no techIds until the backfill runs — fall back to assignedTo.
 */

export function pdiTechIds(pdi) {
  if (!pdi) return [];
  if (Array.isArray(pdi.techIds) && pdi.techIds.length) return pdi.techIds;
  return pdi.assignedTo ? [pdi.assignedTo] : [];
}

export function isAssignedTech(pdi, uid) {
  return !!uid && pdiTechIds(pdi).includes(uid);
}

/** Display string for every assigned tech: "Alice + Bob", or the legacy single name. */
export function techNamesDisplay(pdi) {
  if (!pdi) return '';
  if (Array.isArray(pdi.techNames) && pdi.techNames.length) {
    return pdi.techNames.join(' + ');
  }
  return pdi.technicianName || '';
}
