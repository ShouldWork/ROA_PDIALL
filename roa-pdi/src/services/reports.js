import { createElement } from 'react';
import { pdf } from '@react-pdf/renderer';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../firebase';
import { registerReportFonts } from '../reports/fonts';
import InternalReport from '../reports/InternalReport';
import CustomerReport from '../reports/CustomerReport';
import { setReportUrls } from './pdi';

// Storage path layout: pdi_reports/{pdiId}/{kind}-{roNumber}.pdf
// NOTE: Storage security rules must permit authenticated writes under
// pdi_reports/. Those rules are not yet in this repo — see the reports
// follow-up before relying on this in production.
function reportPath(pdiId, kind, roNumber) {
  const safeRO = String(roNumber || pdiId).replace(/[^a-zA-Z0-9_-]/g, '_');
  return `pdi_reports/${pdiId}/${kind}-${safeRO}.pdf`;
}

async function renderAndUpload(component, props, pdiId, kind, roNumber) {
  const blob = await pdf(createElement(component, props)).toBlob();
  const storageRef = ref(storage, reportPath(pdiId, kind, roNumber));
  await uploadBytes(storageRef, blob, { contentType: 'application/pdf' });
  return getDownloadURL(storageRef);
}

const MAX_PHOTOS_PER_ITEM = 4;

// Storage rules cap a report upload at 5 MB, and full-resolution phone
// photos embedded raw blow past that on any PDI with a handful of fails.
// 1200px JPEG at this quality lands around 100-250 KB per photo, which
// reads perfectly well at the report's 78pt thumbnail size and full-page
// zoom alike.
const MAX_EDGE_PX  = 1200;
const JPEG_QUALITY = 0.72;

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload  = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function fetchAsDataUrl(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const blob = await res.blob();
  try {
    const bitmap = await createImageBitmap(blob);
    const scale  = Math.min(1, MAX_EDGE_PX / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width  = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return canvas.toDataURL('image/jpeg', JPEG_QUALITY);
  } catch {
    // Format the browser can't decode to a bitmap: embed the raw bytes and
    // let react-pdf try (or drop it via the caller's per-photo catch).
    return blobToDataUrl(blob);
  }
}

/**
 * Resolve each item's photos to data URLs before rendering. react-pdf fetches
 * remote images itself with no per-image error handling, so one blocked or
 * broken URL silently drops the bitmap (or rejects the whole render). With a
 * prefetch, a failed photo degrades to a counted "photo unavailable" line in
 * the report instead of an empty frame.
 */
async function resolveItemImages(items) {
  return Promise.all(
    items.map(async (item) => {
      const urls = Array.isArray(item.images)
        ? item.images.slice(0, MAX_PHOTOS_PER_ITEM)
        : [];
      if (urls.length === 0) return item;
      const fetched = await Promise.all(
        urls.map((url) => fetchAsDataUrl(url).catch(() => null)),
      );
      return {
        ...item,
        images:        fetched.filter(Boolean),
        missingImages: fetched.filter((f) => !f).length,
      };
    }),
  );
}

/**
 * Generate both PDI report variants, upload them to Storage, and write the
 * download URLs back onto the PDI document.
 *
 * Returns { reportUrl, internalReportUrl }. Throws if any step fails — callers
 * should surface the error to the user and leave the PDI untouched (the URLs
 * are only written once both PDFs upload successfully).
 */
export async function generatePDIReports(pdi, items, uid) {
  registerReportFonts();

  // Only the internal report embeds photos; the customer report is text-only.
  const itemsWithImages = await resolveItemImages(items);

  const [internalReportUrl, reportUrl] = await Promise.all([
    renderAndUpload(InternalReport, { pdi, items: itemsWithImages }, pdi.id, 'internal', pdi.repairOrderNumber),
    renderAndUpload(CustomerReport, { pdi, items }, pdi.id, 'customer', pdi.repairOrderNumber),
  ]);

  await setReportUrls(pdi.id, { reportUrl, internalReportUrl }, uid);
  return { reportUrl, internalReportUrl };
}
