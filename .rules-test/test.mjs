import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, collection, query, orderBy, where, updateDoc, deleteDoc } from 'firebase/firestore';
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

// ── Knowledge Base (kb_articles) ──────────────────────────────────────────
await env.withSecurityRulesDisabled(async (ctx) => {
  await setDoc(doc(ctx.firestore(), 'kb_articles', 'a1'),
    { title: 'Axle torque spec', category: 'tech_reference', updatedAt: 1 });
  await setDoc(doc(ctx.firestore(), 'users', 'inactive1'),
    { active: false, role: 'technician', displayName: 'Gone Tech' });
});

// 9. Every active role can read; the app's list query works
await check('tech GET kb article allowed',
  assertSucceeds(getDoc(doc(techDb, 'kb_articles', 'a1'))));
await check('tech LIST kb_articles orderBy(updatedAt desc) allowed',
  assertSucceeds(getDocs(query(collection(techDb, 'kb_articles'), orderBy('updatedAt', 'desc')))));
await check('service_writer GET kb article allowed',
  assertSucceeds(getDoc(doc(swDb, 'kb_articles', 'a1'))));

// 10. Writes are office-only
await check('service_writer CREATE kb article allowed',
  assertSucceeds(setDoc(doc(swDb, 'kb_articles', 'a2'),
    { title: 'Winterizing', category: 'troubleshooting', updatedAt: 2 })));
await check('tech CREATE kb article DENIED',
  assertFails(setDoc(doc(techDb, 'kb_articles', 'a3'), { title: 'nope', updatedAt: 3 })));
await check('tech UPDATE kb article DENIED',
  assertFails(updateDoc(doc(techDb, 'kb_articles', 'a1'), { title: 'edited' })));

// 11. Inactive and anonymous users are locked out
await check('inactive user GET kb article DENIED',
  assertFails(getDoc(doc(env.authenticatedContext('inactive1').firestore(), 'kb_articles', 'a1'))));
await check('unauthenticated GET kb article DENIED',
  assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'kb_articles', 'a1'))));

// ── Knowledge Base suggestions (kb_suggestions) ───────────────────────────
await env.withSecurityRulesDisabled(async (ctx) => {
  await setDoc(doc(ctx.firestore(), 'kb_suggestions', 's1'), {
    articleId: 'a1', articleTitle: 'Axle torque spec',
    text: 'Torque value changed in 2026 models', suggestedBy: TECH,
    suggestedByName: 'Tech One', status: 'pending', createdAt: 1,
  });
});

// 12. Any active user can suggest; the app's pending query works for office
await check('tech CREATE kb suggestion allowed',
  assertSucceeds(setDoc(doc(techDb, 'kb_suggestions', 's2'),
    { articleId: null, articleTitle: '', text: 'Need a generator article',
      suggestedBy: TECH, suggestedByName: 'Tech One', status: 'pending', createdAt: 2 })));
await check('service_writer LIST pending kb_suggestions allowed',
  assertSucceeds(getDocs(query(collection(swDb, 'kb_suggestions'),
    where('status', '==', 'pending')))));
await check('service_writer UPDATE kb suggestion (resolve) allowed',
  assertSucceeds(updateDoc(doc(swDb, 'kb_suggestions', 's1'),
    { status: 'done', reviewedBy: 'sw1' })));

// 13. Techs cannot read the queue or touch others' suggestions
await check('tech GET kb suggestion DENIED',
  assertFails(getDoc(doc(techDb, 'kb_suggestions', 's1'))));
await check('tech UPDATE kb suggestion DENIED',
  assertFails(updateDoc(doc(techDb, 'kb_suggestions', 's1'), { status: 'done' })));
await check('service_writer DELETE kb suggestion DENIED (admin only)',
  assertFails(deleteDoc(doc(swDb, 'kb_suggestions', 's1'))));

// 14. Inactive and anonymous users cannot suggest
await check('inactive user CREATE kb suggestion DENIED',
  assertFails(setDoc(doc(env.authenticatedContext('inactive1').firestore(), 'kb_suggestions', 's3'),
    { text: 'nope', status: 'pending' })));
await check('unauthenticated CREATE kb suggestion DENIED',
  assertFails(setDoc(doc(env.unauthenticatedContext().firestore(), 'kb_suggestions', 's4'),
    { text: 'nope', status: 'pending' })));

// ── Delivery Calendar upgrades (status enum must match UpgradeStatus) ──────
await env.withSecurityRulesDisabled(async (ctx) => {
  await setDoc(doc(ctx.firestore(), 'deals', 'd1'), { dealname: 'Test Deal' });
  await setDoc(doc(ctx.firestore(), 'deals', 'd1', 'upgrades', 'u1'),
    { name: 'Solar kit', partsCost: 1000, laborCost: 250, status: 'PENDING' });
});

// 15. The app's real statuses pass; the phantom INSTALLED does not
await check('active user UPDATE upgrade to IN_PROGRESS allowed (was denied pre-fix)',
  assertSucceeds(updateDoc(doc(techDb, 'deals', 'd1', 'upgrades', 'u1'), { status: 'IN_PROGRESS' })));
await check('active user CREATE upgrade with COMPLETED allowed',
  assertSucceeds(setDoc(doc(techDb, 'deals', 'd1', 'upgrades', 'u2'),
    { name: 'Lift kit', partsCost: 2000, laborCost: 500, status: 'COMPLETED' })));
await check('UPDATE upgrade to INSTALLED DENIED (not a real status)',
  assertFails(updateDoc(doc(techDb, 'deals', 'd1', 'upgrades', 'u1'), { status: 'INSTALLED' })));
await check('unauthenticated GET upgrade DENIED',
  assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'deals', 'd1', 'upgrades', 'u1'))));

// ── Invites + users create hardening ───────────────────────────────────────
await env.withSecurityRulesDisabled(async (ctx) => {
  await setDoc(doc(ctx.firestore(), 'users', 'admin1'),
    { active: true, role: 'admin', displayName: 'Admin One' });
  await setDoc(doc(ctx.firestore(), 'invites', 'newtech@rvsofamerica.com'), {
    email: 'newtech@rvsofamerica.com', role: 'technician', status: 'pending',
    invitedBy: 'admin1', invitedByName: 'Admin One', createdAt: 1,
  });
});

const adminDb   = env.authenticatedContext('admin1').firestore();
const newTechDb = env.authenticatedContext('newtech1',
  { email: 'newtech@rvsofamerica.com', email_verified: true }).firestore();
const freshDb   = env.authenticatedContext('fresh1',
  { email: 'fresh@rvsofamerica.com', email_verified: true }).firestore();
const evilDb    = env.authenticatedContext('evil1',
  { email: 'evil@rvsofamerica.com', email_verified: true }).firestore();
const randoDb   = env.authenticatedContext('rando1',
  { email: 'rando@gmail.com', email_verified: true }).firestore();

// 16. Invite management is admin-only
await check('admin CREATE invite allowed',
  assertSucceeds(setDoc(doc(adminDb, 'invites', 'newsw@rvsofamerica.com'),
    { email: 'newsw@rvsofamerica.com', role: 'service_writer', status: 'pending',
      invitedBy: 'admin1', invitedByName: 'Admin One', createdAt: 2 })));
await check('service_writer CREATE invite DENIED',
  assertFails(setDoc(doc(swDb, 'invites', 'x@rvsofamerica.com'),
    { email: 'x@rvsofamerica.com', role: 'technician', status: 'pending' })));
await check('admin CREATE invite with bogus role DENIED',
  assertFails(setDoc(doc(adminDb, 'invites', 'y@rvsofamerica.com'),
    { email: 'y@rvsofamerica.com', role: 'superuser', status: 'pending' })));
await check('tech READ someone else\'s invite DENIED',
  assertFails(getDoc(doc(techDb, 'invites', 'newtech@rvsofamerica.com'))));

// 17. Invited first sign-in: active profile with the invited role
await check('invited user CREATE active profile with invited role allowed',
  assertSucceeds(setDoc(doc(newTechDb, 'users', 'newtech1'),
    { uid: 'newtech1', email: 'newtech@rvsofamerica.com', displayName: 'New Tech',
      role: 'technician', active: true, createdAt: 3 })));
await check('invitee UPDATE own invite to claimed allowed',
  assertSucceeds(updateDoc(doc(newTechDb, 'invites', 'newtech@rvsofamerica.com'),
    { status: 'claimed', claimedBy: 'newtech1', claimedAt: 4 })));

// 18. Self-provisioning is closed
await check('uninvited user CREATE active admin profile DENIED (the old hole)',
  assertFails(setDoc(doc(evilDb, 'users', 'evil1'),
    { uid: 'evil1', email: 'evil@rvsofamerica.com', role: 'admin', active: true })));
await check('uninvited ROA user CREATE pending profile still allowed',
  assertSucceeds(setDoc(doc(freshDb, 'users', 'fresh1'),
    { uid: 'fresh1', email: 'fresh@rvsofamerica.com', displayName: 'Fresh',
      role: null, active: false, createdAt: 5 })));
await check('non-ROA account CREATE profile DENIED',
  assertFails(setDoc(doc(randoDb, 'users', 'rando1'),
    { uid: 'rando1', email: 'rando@gmail.com', role: null, active: false })));

// ── Q & A board + article comments ─────────────────────────────────────────
await env.withSecurityRulesDisabled(async (ctx) => {
  await setDoc(doc(ctx.firestore(), 'qa_questions', 'q1'), {
    title: 'Cerbo drops Wi-Fi', body: 'After towing it loses the network.',
    tags: ['victron'], authorId: TECH, authorName: 'Tech One',
    status: 'open', acceptedReplyId: null, upvotes: [],
    replyCount: 0, createdAt: 1, lastActivityAt: 1,
  });
  await setDoc(doc(ctx.firestore(), 'qa_questions', 'q1', 'replies', 'r1'), {
    body: 'Re-select the network in Remote Console.', authorId: 'sw1',
    authorName: 'SW One', upvotes: [], createdAt: 2,
  });
  await setDoc(doc(ctx.firestore(), 'kb_articles', 'a1', 'comments', 'c1'),
    { body: 'Great article', authorId: 'sw1', authorName: 'SW One', createdAt: 1 });
});

// 19. Everyone active participates in Q & A
await check('tech LIST questions orderBy(lastActivityAt desc) allowed',
  assertSucceeds(getDocs(query(collection(techDb, 'qa_questions'), orderBy('lastActivityAt', 'desc')))));
await check('tech CREATE own question allowed',
  assertSucceeds(setDoc(doc(techDb, 'qa_questions', 'q2'),
    { title: 'Torque spec?', body: 'XT19 axle bolts.', tags: [], authorId: TECH,
      authorName: 'Tech One', status: 'open', acceptedReplyId: null,
      upvotes: [], replyCount: 0, createdAt: 3, lastActivityAt: 3 })));
await check('tech CREATE question with forged author DENIED',
  assertFails(setDoc(doc(techDb, 'qa_questions', 'q3'),
    { title: 'x', body: 'y', authorId: 'sw1', status: 'open' })));
await check('tech2 UPVOTE someone else\'s question allowed',
  assertSucceeds(updateDoc(doc(tech2Db, 'qa_questions', 'q1'), { upvotes: ['tech2'] })));
await check('tech2 EDIT someone else\'s question body DENIED',
  assertFails(updateDoc(doc(tech2Db, 'qa_questions', 'q1'), { body: 'vandalized' })));
await check('author ACCEPT answer on own question allowed',
  assertSucceeds(updateDoc(doc(techDb, 'qa_questions', 'q1'),
    { acceptedReplyId: 'r1', status: 'answered' })));
await check('service_writer MODERATE question (tags) allowed',
  assertSucceeds(updateDoc(doc(swDb, 'qa_questions', 'q1'), { tags: ['victron', 'wifi'] })));
await check('tech2 DELETE someone else\'s question DENIED',
  assertFails(deleteDoc(doc(tech2Db, 'qa_questions', 'q2'))));
await check('author DELETE own question allowed',
  assertSucceeds(deleteDoc(doc(techDb, 'qa_questions', 'q2'))));

// 20. Replies
await check('tech CREATE reply + bump counters (batch shape) allowed',
  assertSucceeds((async () => {
    await setDoc(doc(techDb, 'qa_questions', 'q1', 'replies', 'r2'),
      { body: 'Also check the GX firmware.', authorId: TECH, authorName: 'Tech One', upvotes: [], createdAt: 4 });
    await updateDoc(doc(techDb, 'qa_questions', 'q1'), { replyCount: 2, lastActivityAt: 4 });
  })()));
await check('tech2 UPVOTE a reply allowed',
  assertSucceeds(updateDoc(doc(tech2Db, 'qa_questions', 'q1', 'replies', 'r1'), { upvotes: ['tech2'] })));
await check('tech2 EDIT someone else\'s reply body DENIED',
  assertFails(updateDoc(doc(tech2Db, 'qa_questions', 'q1', 'replies', 'r1'), { body: 'nope' })));
await check('inactive user READ questions DENIED',
  assertFails(getDoc(doc(env.authenticatedContext('inactive1').firestore(), 'qa_questions', 'q1'))));

// 21. Article comments
await check('tech CREATE article comment allowed',
  assertSucceeds(setDoc(doc(techDb, 'kb_articles', 'a1', 'comments', 'c2'),
    { body: 'The 2026 part number changed.', authorId: TECH, authorName: 'Tech One', createdAt: 2 })));
await check('tech LIST article comments allowed',
  assertSucceeds(getDocs(query(collection(techDb, 'kb_articles', 'a1', 'comments'), orderBy('createdAt', 'asc')))));
await check('tech DELETE someone else\'s comment DENIED',
  assertFails(deleteDoc(doc(techDb, 'kb_articles', 'a1', 'comments', 'c1'))));
await check('service_writer DELETE any comment allowed',
  assertSucceeds(deleteDoc(doc(swDb, 'kb_articles', 'a1', 'comments', 'c2'))));
await check('unauthenticated READ article comments DENIED',
  assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'kb_articles', 'a1', 'comments', 'c1'))));

// ── Notification preferences (users self-update whitelist) ─────────────────
await check('tech UPDATE own notification toggles allowed',
  assertSucceeds(updateDoc(doc(techDb, 'users', TECH),
    { notifyQaQuestions: true, notifyQaReplies: false })));
await check('tech UPDATE own toggles + lastLoginAt together allowed',
  assertSucceeds(updateDoc(doc(techDb, 'users', TECH),
    { notifyQaQuestions: false, lastLoginAt: 9 })));
await check('tech UPDATE own kbFavorites allowed',
  assertSucceeds(updateDoc(doc(techDb, 'users', TECH), { kbFavorites: ['a1', 'a2'] })));
await check('tech UPDATE someone else\'s kbFavorites DENIED',
  assertFails(updateDoc(doc(techDb, 'users', 'tech2'), { kbFavorites: ['a1'] })));
await check('tech UPDATE own role alongside toggles DENIED',
  assertFails(updateDoc(doc(techDb, 'users', TECH),
    { notifyQaQuestions: true, role: 'admin' })));
await check('tech UPDATE someone else\'s toggles DENIED',
  assertFails(updateDoc(doc(techDb, 'users', 'tech2'), { notifyQaQuestions: true })));

await env.cleanup();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
