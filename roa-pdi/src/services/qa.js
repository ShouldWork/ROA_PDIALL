import {
  collection, doc, query, orderBy, onSnapshot, addDoc, updateDoc,
  deleteDoc, writeBatch, serverTimestamp, arrayUnion, arrayRemove,
  increment,
} from 'firebase/firestore';
import { db } from '../firebase';

/**
 * Q & A board (`qa_questions` + `qa_questions/{id}/replies`).
 *
 * A question:
 *   title / body     — free text (English or Spanish, whatever the author
 *                      writes; no localization layer, it's a conversation)
 *   tags             — lowercase strings, free-form
 *   authorId/Name/Photo
 *   status           — 'open' | 'answered'
 *   acceptedReplyId  — reply highlighted as the answer (null until accepted)
 *   upvotes          — array of uids
 *   replyCount / lastActivityAt — denormalized for the board listing
 *
 * A reply: body, authorId/Name/Photo, upvotes, createdAt. Flat and
 * chronological; the accepted one is pinned on top by the UI.
 */

export const MAX_QUESTION_TITLE = 160;
export const MAX_POST_CHARS = 4000;
export const MAX_TAGS = 5;

export function normalizeTag(tag) {
  return tag.trim().toLowerCase().replace(/\s+/g, '-').slice(0, 24);
}

// ── Questions ─────────────────────────────────────────────────────────────────

export function subscribeQuestions(callback, onError) {
  const q = query(collection(db, 'qa_questions'), orderBy('lastActivityAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    onError ?? ((err) => console.error('QA questions listener error:', err)),
  );
}

export function subscribeQuestion(questionId, callback, onError) {
  return onSnapshot(
    doc(db, 'qa_questions', questionId),
    (snap) => callback(snap.exists() ? { id: snap.id, ...snap.data() } : null),
    onError ?? ((err) => console.error('QA question listener error:', err)),
  );
}

export async function askQuestion({ title, body, tags, author }) {
  const ref = await addDoc(collection(db, 'qa_questions'), {
    title: title.trim(),
    body:  body.trim(),
    tags:  [...new Set(tags.map(normalizeTag).filter(Boolean))].slice(0, MAX_TAGS),
    authorId:    author.uid,
    authorName:  author.displayName ?? '',
    authorPhoto: author.photoURL ?? '',
    status: 'open',
    acceptedReplyId: null,
    upvotes: [],
    replyCount: 0,
    createdAt:      serverTimestamp(),
    lastActivityAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateQuestion(questionId, { title, body, tags }) {
  await updateDoc(doc(db, 'qa_questions', questionId), {
    title: title.trim(),
    body:  body.trim(),
    tags:  [...new Set(tags.map(normalizeTag).filter(Boolean))].slice(0, MAX_TAGS),
  });
}

export async function deleteQuestion(questionId) {
  // Replies are left in place (orphaned subcollection) — acceptable for an
  // internal board; a scheduled cleanup can reap them if it ever matters.
  await deleteDoc(doc(db, 'qa_questions', questionId));
}

export async function toggleQuestionUpvote(questionId, uid, hasVoted) {
  await updateDoc(doc(db, 'qa_questions', questionId), {
    upvotes: hasVoted ? arrayRemove(uid) : arrayUnion(uid),
  });
}

/** Question author or office: mark a reply as the answer (or clear it). */
export async function acceptAnswer(questionId, replyId) {
  await updateDoc(doc(db, 'qa_questions', questionId), {
    acceptedReplyId: replyId,
    status: replyId ? 'answered' : 'open',
  });
}

// ── Replies ───────────────────────────────────────────────────────────────────

export function subscribeReplies(questionId, callback, onError) {
  const q = query(
    collection(db, 'qa_questions', questionId, 'replies'),
    orderBy('createdAt', 'asc'),
  );
  return onSnapshot(
    q,
    (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    onError ?? ((err) => console.error('QA replies listener error:', err)),
  );
}

export async function addReply(questionId, body, author) {
  const batch    = writeBatch(db);
  const replyRef = doc(collection(db, 'qa_questions', questionId, 'replies'));
  batch.set(replyRef, {
    body: body.trim(),
    authorId:    author.uid,
    authorName:  author.displayName ?? '',
    authorPhoto: author.photoURL ?? '',
    upvotes: [],
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'qa_questions', questionId), {
    replyCount:     increment(1),
    lastActivityAt: serverTimestamp(),
  });
  await batch.commit();
  return replyRef.id;
}

export async function deleteReply(questionId, replyId) {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'qa_questions', questionId, 'replies', replyId));
  batch.update(doc(db, 'qa_questions', questionId), {
    replyCount: increment(-1),
    lastActivityAt: serverTimestamp(),
  });
  await batch.commit();
}

export async function toggleReplyUpvote(questionId, replyId, uid, hasVoted) {
  await updateDoc(doc(db, 'qa_questions', questionId, 'replies', replyId), {
    upvotes: hasVoted ? arrayRemove(uid) : arrayUnion(uid),
  });
}
