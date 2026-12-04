import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, collection, query, orderBy, where, updateDoc } from 'firebase/firestore';
import { readFileSync } from 'node:fs';

const TECH = 'tech1';

const env = await initializeTestEnvironment({
  projectId: 'roa-rules-test',
  firestore: { rules: readFileSync('./firestore.rules', 'utf8') },
});

// Seed data with rules bypassed — mirrors real production shape.
await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'users', TECH),   { active: true, role: 'technician', displayName: 'Tech One' });
  await setDoc(doc(db, 'users', 'tech2'), { active: true, role: 'technician', displayName: 'Tech Two' });
  await setDoc(doc(db, 'users', 'sw1'),  { active: true, role: 'service_writer', displayName: 'SW One' });
  await setDoc(doc(db, 'pdis', 'p1'),    { repairOrderNumber: 'RO1', status: 'in_progress', assignedTo: TECH });
  await setDoc(doc(db, 'pdis', 'p1', 'items', 'i1'), { category: 'Exterior', sort: 1, result: null, note: null, assignedTo: TECH });
  await setDoc(doc(db, 'pdis', 'p1', 'items', 'i2'), { category: 'Interior', sort: 2, result: null, note: null, assignedTo: TECH });
  // Multi-tech PDI: tech1 primary, tech2 second. Items only denormalize the
  // primary uid — exactly what createPDI writes after the multi-tech change.
  await setDoc(doc(db, 'pdis', 'p2'), {
    repairOrderNumber: 'RO2', status: 'in_progress',
    assignedTo: TECH, techIds: [TECH, 'tech2'], techNames: ['Tech One', 'Tech Two'],
  });
  await setDoc(doc(db, 'pdis', 'p2', 'items', 'i1'), { category: 'Exterior', sort: 1, result: null, note: null, assignedTo: TECH });
  await setDoc(doc(db, 'users', 'tech3'), { active: true, role: 'technician', displayName: 'Tech Three' });
});

const techDb = env.authenticatedContext(TECH).firestore();
const swDb   = env.authenticatedContext('sw1').firestore();

let pass = 0, fail = 0;
async function check(label, assertion) {
  try { await assertion; console.log('PASS  ' + label); pass++; }
  catch (e) { console.log('FAIL  ' + label + '  →  ' + e.message.split('\n')[0]); fail++; }
}

// 1. Single-doc reads work for the assigned technician
await check('tech GET pdis/p1 allowed',
  assertSucceeds(getDoc(doc(techDb, 'pdis', 'p1'))));
await check('tech GET single item allowed',
  assertSucceeds(getDoc(doc(techDb, 'pdis', 'p1', 'items', 'i1'))));

// 2. The exact query usePDI.js runs today (no assignedTo filter) — fixed by
// the parent-lookup branch in the read rule
await check('tech LIST items WITHOUT assignedTo filter is ALLOWED (fixed)',
  assertSucceeds(getDocs(query(collection(techDb, 'pdis', 'p1', 'items'), orderBy('category'), orderBy('sort')))));

// 2b. A technician who is NOT assigned still cannot list another tech's items
await check('other tech LIST items still DENIED',
  assertFails(getDocs(query(collection(env.authenticatedContext('tech2').firestore(), 'pdis', 'p1', 'items'), orderBy('category'), orderBy('sort')))));

// 3. Same query with the filter added — the proposed fix
await check('tech LIST items WITH where(assignedTo==uid) is ALLOWED (the fix)',
  assertSucceeds(getDocs(query(collection(techDb, 'pdis', 'p1', 'items'),
    where('assignedTo', '==', TECH), orderBy('category'), orderBy('sort')))));

// 4. Service writer / admin path is query-independent — works unfiltered
await check('service_writer LIST items unfiltered allowed',
  assertSucceeds(getDocs(query(collection(swDb, 'pdis', 'p1', 'items'), orderBy('category'), orderBy('sort')))));

// 5. Sanity: tech can still write result + note to their item
await check('tech UPDATE item result+note allowed',
  assertSucceeds(updateDoc(doc(techDb, 'pdis', 'p1', 'items', 'i1'), { result: 'fail', note: 'broken latch' })));

// ── Multi-tech (techIds) ──────────────────────────────────────────────────
const tech2Db = env.authenticatedContext('tech2').firestore();
const tech3Db = env.authenticatedContext('tech3').firestore();

// 6. Second tech (in techIds, not assignedTo) has full working access
await check('second tech GET pdis/p2 allowed',
  assertSucceeds(getDoc(doc(tech2Db, 'pdis', 'p2'))));
await check('second tech LIST p2 by techIds array-contains allowed',
  assertSucceeds(getDocs(query(collection(tech2Db, 'pdis'),
    where('techIds', 'array-contains', 'tech2')))));
await check('second tech LIST p2 items (unfiltered) allowed',
  assertSucceeds(getDocs(query(collection(tech2Db, 'pdis', 'p2', 'items'), orderBy('category'), orderBy('sort')))));
await check('second tech UPDATE p2 item allowed (parent techIds lookup)',
  assertSucceeds(updateDoc(doc(tech2Db, 'pdis', 'p2', 'items', 'i1'), { result: 'pass' })));
await check('second tech UPDATE p2 doc allowed (status/progress writes)',
  assertSucceeds(updateDoc(doc(tech2Db, 'pdis', 'p2'), { status: 'paused' })));

// 7. Primary tech on a multi-tech PDI keeps working
await check('primary tech GET pdis/p2 allowed',
  assertSucceeds(getDoc(doc(techDb, 'pdis', 'p2'))));
await check('primary tech UPDATE p2 item allowed',
  assertSucceeds(updateDoc(doc(techDb, 'pdis', 'p2', 'items', 'i1'), { result: 'fail' })));

// 8. A tech NOT on the PDI is still locked out
await check('uninvolved tech GET pdis/p2 DENIED',
  assertFails(getDoc(doc(tech3Db, 'pdis', 'p2'))));
await check('uninvolved tech LIST p2 items DENIED',
  assertFails(getDocs(query(collection(tech3Db, 'pdis', 'p2', 'items'), orderBy('category'), orderBy('sort')))));
await check('uninvolved tech UPDATE p2 item DENIED',
  assertFails(updateDoc(doc(tech3Db, 'pdis', 'p2', 'items', 'i1'), { result: 'pass' })));

await env.cleanup();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
