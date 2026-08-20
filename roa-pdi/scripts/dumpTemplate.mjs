/**
 * dumpTemplate.mjs — export every pdi_template_items doc as JSON so the
 * Spanish translations can be authored against the exact live text.
 *
 * Usage: node scripts/dumpTemplate.mjs > template-dump.json
 * Requires application-default credentials, same as the other scripts.
 */

import admin from 'firebase-admin';

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'roa-delivery';

admin.initializeApp({
  credential: admin.credential.applicationDefault(),
  projectId: PROJECT_ID,
});

const snap = await admin.firestore().collection('pdi_template_items').get();
const rows = snap.docs.map((d) => {
  const x = d.data();
  return {
    id: d.id,
    category: x.category ?? null,
    subcategory: x.subcategory ?? null,
    itemText: x.itemText ?? null,
    isAccessory: x.isAccessory ?? false,
    active: x.active ?? true,
    itemText_es: x.itemText_es ?? null,
  };
});
console.log(JSON.stringify(rows, null, 1));
