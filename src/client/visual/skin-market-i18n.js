/**
 * dsh-skill-harbor — skill market copy localization (0.9.96 slice).
 *
 * Pure helper: no DOM, no imports. An entry may carry an optional
 * `i18n: { [locale]: { displayName?, name?, description?, tags? } }` map.
 * Missing, blank or malformed fields fall back to the entry's top-level copy
 * independently; nothing is machine-translated at runtime.
 *
 * `name` always stays the stable package id. The translated title lives in
 * `displayName` (bucket.displayName first, then bucket.name).
 */

function skinMarketI18nTag(value) {
  return typeof value === 'string' ? value.trim().replace(/_/g, '-').toLowerCase() : '';
}

function skinMarketI18nText(value) {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : '';
}

function skinMarketI18nTags(value) {
  if (!Array.isArray(value)) return null;
  const tags = [];
  for (const item of value) {
    if (typeof item !== 'string' || item.trim() === '') continue;
    tags.push(item.trim());
  }
  return tags.length > 0 ? tags : null;
}

/** Exact tag, then its base language, then any regional variant when only a base was asked for. */
function skinMarketI18nBucket(i18n, lang) {
  if (i18n === null || typeof i18n !== 'object' || Array.isArray(i18n)) return null;
  const tag = skinMarketI18nTag(lang);
  if (tag === '') return null;
  const keys = Object.keys(i18n);
  const base = tag.split('-')[0] ?? tag;
  const wanted = tag === base ? [base] : [tag, base];
  for (const candidate of wanted) {
    const hit = keys.find((key) => key.toLowerCase() === candidate);
    if (hit !== undefined) return i18n[hit];
  }
  if (tag === base) {
    const hit = keys.find((key) => key.toLowerCase().split('-')[0] === base);
    if (hit !== undefined) return i18n[hit];
  }
  return null;
}

/**
 * Resolve one market entry's display copy for a UI language.
 * @param {object} entry raw or already aggregated catalog entry
 * @param {string} lang UI locale tag (zh, en, ja, zh-CN, …)
 * @returns {object} shallow copy with displayName/description/tags resolved + `localized` flag
 */
export function pickLocalized(entry, lang) {
  const base = entry !== null && typeof entry === 'object' ? entry : {};
  const rawBucket = skinMarketI18nBucket(base.i18n, lang);
  const bucket = rawBucket !== null && typeof rawBucket === 'object' && !Array.isArray(rawBucket) ? rawBucket : null;
  const bucketDisplay = bucket ? (skinMarketI18nText(bucket.displayName) || skinMarketI18nText(bucket.name)) : '';
  const bucketDescription = bucket ? skinMarketI18nText(bucket.description) : '';
  const bucketTags = bucket ? skinMarketI18nTags(bucket.tags) : null;
  const baseDisplay = skinMarketI18nText(base.displayName) || skinMarketI18nText(base.name);
  const baseDescription = typeof base.description === 'string' ? base.description : '';
  const baseTags = Array.isArray(base.tags) ? base.tags.slice() : [];
  return {
    ...base,
    displayName: bucketDisplay || baseDisplay,
    description: bucketDescription || baseDescription,
    tags: bucketTags ?? baseTags,
    localized: Boolean(bucketDisplay || bucketDescription || bucketTags),
  };
}
