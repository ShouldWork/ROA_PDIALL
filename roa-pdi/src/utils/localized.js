import i18n from '../i18n';

/**
 * Display-language accessors for checklist content. English is canonical
 * (grouping keys, reports, analytics all use the base fields); the _es
 * fields are display-only and fall back to English when missing, which is
 * exactly what happens on PDIs created before the translations were seeded.
 */
const es = () => i18n.language === 'es';

export function localizedItemText(item) {
  return (es() && item?.itemText_es) || item?.itemText || '';
}

export function localizedSubcategory(item) {
  return (es() && item?.subcategory_es) || item?.subcategory || '';
}

/** Takes any item of the category (they share the translation). */
export function localizedCategory(name, sampleItem) {
  return (es() && sampleItem?.category_es) || name || '';
}

// ── Knowledge Base articles (same canonical-English model) ────────────────────

export function localizedKbTitle(article) {
  return (es() && article?.title_es) || article?.title || '';
}

export function localizedKbBody(article) {
  return (es() && article?.body_es) || article?.body || '';
}
