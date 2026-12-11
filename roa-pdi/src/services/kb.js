import {
  collection, doc, query, orderBy, where, onSnapshot,
  addDoc, setDoc, updateDoc, deleteDoc, serverTimestamp,
  arrayUnion, arrayRemove,
} from 'firebase/firestore';
import {
  ref as storageRef, uploadBytesResumable, getDownloadURL, deleteObject,
} from 'firebase/storage';
import { db, storage } from '../firebase';

/**
 * Knowledge Base articles (`kb_articles` collection, `kb/` Storage path).
 *
 * An article:
 *   section        — one of KB_SECTIONS (English key, canonical)
 *   title / body   — English, canonical
 *   title_es / body_es — display-only Spanish, falls back to English
 *   manufacturers  — [] = applies to everything, else ['PAUSE'] / ['MDC'] / both
 *   attachments    — [{ name, path, url, size, contentType }] in Storage under
 *                    kb/{articleId}/
 *
 * NOTE: the shared project's Firestore/Storage rules are deployed from the
 * roa-delivery-calendar repo. Reads and writes here fail with
 * permission-denied until the kb rules land there (see
 * Documents/KB_SHARED_RULES.md).
 */

export const KB_SECTIONS = ['reference', 'troubleshooting', 'manuals', 'rnd'];

// Manuals can be full manufacturer PDFs — well past the 5 MB report cap,
// which is why kb/ gets its own Storage rule with its own ceiling.
const MAX_ATTACHMENT_MB = 50;
export const MAX_ATTACHMENTS = 10;

// ── Articles ──────────────────────────────────────────────────────────────────

export function subscribeKbArticles(callback, onError) {
  const q = query(collection(db, 'kb_articles'), orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    onError ?? ((err) => console.error('KB articles listener error:', err)),
  );
}

export function subscribeKbArticle(articleId, callback, onError) {
  return onSnapshot(
    doc(db, 'kb_articles', articleId),
    (snap) => callback(snap.exists() ? { id: snap.id, ...snap.data() } : null),
    onError ?? ((err) => console.error('KB article listener error:', err)),
  );
}

/**
 * A fresh doc ref, created BEFORE the article is saved so attachment uploads
 * have a stable kb/{articleId}/ folder while the form is still open.
 */
export function newKbArticleRef() {
  return doc(collection(db, 'kb_articles'));
}

export async function createKbArticle(ref, data, uid) {
  await setDoc(ref, {
    ...data,
    createdAt: serverTimestamp(),
    createdBy: uid,
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  });
  return ref.id;
}

export async function updateKbArticle(articleId, data, uid) {
  await updateDoc(doc(db, 'kb_articles', articleId), {
    ...data,
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  });
}

/** Admin-only in the UI. Removes the doc, then its files (best effort). */
export async function deleteKbArticle(article) {
  await deleteDoc(doc(db, 'kb_articles', article.id));
  await Promise.all(
    (article.attachments ?? []).map((a) => deleteKbAttachment(a.path)),
  );
}

// ── Favorites ─────────────────────────────────────────────────────────────────
//
// Stored on the user's own profile (users/{uid}.kbFavorites, an array of
// article ids), so they follow the person across devices and the profile
// listener keeps the UI live. Rules whitelist exactly this field.

export async function toggleKbFavorite(uid, articleId, isFavorite) {
  await updateDoc(doc(db, 'users', uid), {
    kbFavorites: isFavorite ? arrayRemove(articleId) : arrayUnion(articleId),
  });
}

// ── Article discussion (kb_articles/{id}/comments) ───────────────────────────

export const MAX_COMMENT_CHARS = 2000;

export function subscribeArticleComments(articleId, callback, onError) {
  const q = query(
    collection(db, 'kb_articles', articleId, 'comments'),
    orderBy('createdAt', 'asc'),
  );
  return onSnapshot(
    q,
    (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    onError ?? ((err) => console.error('KB comments listener error:', err)),
  );
}

export async function addArticleComment(articleId, body, author) {
  await addDoc(collection(db, 'kb_articles', articleId, 'comments'), {
    body: body.trim(),
    authorId:    author.uid,
    authorName:  author.displayName ?? '',
    authorPhoto: author.photoURL ?? '',
    createdAt: serverTimestamp(),
  });
}

export async function deleteArticleComment(articleId, commentId) {
  await deleteDoc(doc(db, 'kb_articles', articleId, 'comments', commentId));
}

// ── Attachments ───────────────────────────────────────────────────────────────

const ALLOWED_TYPES = ['application/pdf'];

function isAllowedType(file) {
  return file.type.startsWith('image/') || ALLOWED_TYPES.includes(file.type);
}

/**
 * Upload one attachment into kb/{articleId}/. Resolves to the attachment
 * object stored on the article. onProgress(0–100) during upload.
 */
export function uploadKbAttachment(articleId, file, onProgress) {
  return new Promise((resolve, reject) => {
    if (!isAllowedType(file)) {
      reject(new Error('Only images and PDF files are allowed.'));
      return;
    }
    if (file.size > MAX_ATTACHMENT_MB * 1024 * 1024) {
      reject(new Error(`File must be under ${MAX_ATTACHMENT_MB} MB.`));
      return;
    }

    // Prefix with a timestamp so re-uploading a fixed manual never collides
    // with (or silently replaces) the file an open article still links to.
    const safeName = file.name.replace(/[^\w.\-()\s]/g, '_');
    const path     = `kb/${articleId}/${Date.now()}_${safeName}`;
    const task     = uploadBytesResumable(storageRef(storage, path), file, {
      contentType: file.type,
    });

    task.on(
      'state_changed',
      (snap) => onProgress?.(Math.round((snap.bytesTransferred / snap.totalBytes) * 100)),
      reject,
      async () => {
        const url = await getDownloadURL(task.snapshot.ref);
        resolve({
          name:        file.name,
          path,
          url,
          size:        file.size,
          contentType: file.type,
        });
      },
    );
  });
}

// ── Suggestions ───────────────────────────────────────────────────────────────
//
// Technicians cannot edit articles, so they suggest instead (kb_suggestions
// collection, mirroring the PDI template suggestion flow). The office sees a
// pending-count badge on the KB page and marks each one done or dismissed
// after acting on it — nothing is applied automatically.

export const MAX_SUGGESTION_CHARS = 1000;

export async function submitKbSuggestion({ articleId, articleTitle, text, type, suggestedBy, suggestedByName }) {
  await addDoc(collection(db, 'kb_suggestions'), {
    // 'edit' = change to an existing article, 'article' = new article
    // request, 'document' = request for a document (manual, guide, spec
    // sheet) to be produced or sourced.
    type:            type ?? (articleId ? 'edit' : 'article'),
    articleId:       articleId ?? null,
    articleTitle:    articleTitle ?? '',
    text:            text.trim(),
    suggestedBy,
    suggestedByName: suggestedByName ?? '',
    status:          'pending',
    reviewedBy:      null,
    reviewedAt:      null,
    createdAt:       serverTimestamp(),
  });
}

/**
 * Pending suggestions, newest first. Office-only (rules deny technicians).
 * Sorted client-side so no composite index is needed.
 */
export function subscribeKbSuggestions(callback, onError) {
  const q = query(collection(db, 'kb_suggestions'), where('status', '==', 'pending'));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
      callback(list);
    },
    onError ?? ((err) => console.error('KB suggestions listener error:', err)),
  );
}

/** status: 'done' (acted on) or 'dismissed'. */
export async function resolveKbSuggestion(suggId, uid, status) {
  await updateDoc(doc(db, 'kb_suggestions', suggId), {
    status,
    reviewedBy: uid,
    reviewedAt: serverTimestamp(),
  });
}

export async function deleteKbAttachment(path) {
  try {
    await deleteObject(storageRef(storage, path));
  } catch {
    // Non-critical — the article no longer references the file
  }
}
