import {
  collection, doc, setDoc, updateDoc, deleteDoc, onSnapshot, query,
  orderBy, where, serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase';

// M1: onError callback is now accepted so callers can surface listener failures.
export function subscribeAllUsers(callback, onError) {
  const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    onError ?? ((err) => console.error('subscribeAllUsers error:', err)),
  );
}

export async function updateUserRole(uid, role) {
  await updateDoc(doc(db, 'users', uid), { role });
}

export async function updateUserActive(uid, active) {
  await updateDoc(doc(db, 'users', uid), { active });
}

export async function activateUser(uid, role) {
  await updateDoc(doc(db, 'users', uid), { active: true, role });
}

// ── Invites ───────────────────────────────────────────────────────────────────
//
// An invite pre-authorizes an email + role (invites/{email}, admin-only).
// No email is sent: the invited Team Member just signs in with that Google
// account and AuthContext creates their profile already active with the
// invited role, then marks the invite claimed.

export async function createInvite(email, role, inviter) {
  const id = email.trim().toLowerCase();
  await setDoc(doc(db, 'invites', id), {
    email:         id,
    role,
    status:        'pending',
    invitedBy:     inviter.uid,
    invitedByName: inviter.displayName ?? '',
    createdAt:     serverTimestamp(),
  });
}

/** Pending invites, newest first (sorted client-side; no composite index). */
export function subscribeInvites(callback, onError) {
  const q = query(collection(db, 'invites'), where('status', '==', 'pending'));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
      callback(list);
    },
    onError ?? ((err) => console.error('subscribeInvites error:', err)),
  );
}

export async function revokeInvite(email) {
  await deleteDoc(doc(db, 'invites', email));
}
