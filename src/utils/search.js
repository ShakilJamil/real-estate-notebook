import { PHONETIC_ALIASES } from '../data/districts.js';
import { toEnglishDigits } from './formatters.js';

export function normalizeSearchText(input) {
  return toEnglishDigits(String(input ?? ''))
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim();
}

function expandTokenVariants(token) {
  const variants = new Set([token]);
  const compact = token.replace(/[-_\s]/g, '');
  if (compact) variants.add(compact);

  if (PHONETIC_ALIASES[token]) {
    variants.add(PHONETIC_ALIASES[token]);
  }
  for (const [aliasKey, banglaVal] of Object.entries(PHONETIC_ALIASES)) {
    if (token.length >= 3 && aliasKey.startsWith(token)) {
      variants.add(banglaVal);
    }
  }
  return Array.from(variants);
}

function isSubsequence(needle, haystack) {
  if (!needle || needle.length < 2) return false;
  let i = 0;
  for (let j = 0; j < haystack.length && i < needle.length; j++) {
    if (haystack[j] === needle[i]) i++;
  }
  return i === needle.length;
}

/**
 * Scores an item against a search query using weighted fields.
 * Returns { score, matchedFields } where score > 0 means a match.
 */
export function scoreRecord(query, weightedFields) {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return { score: 1, matchedFields: [] };

  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  let totalScore = 0;
  const matchedFields = new Set();

  for (const rawToken of tokens) {
    const variants = expandTokenVariants(rawToken);
    let tokenBest = 0;

    for (const { key, value, weight = 1 } of weightedFields) {
      const fieldText = normalizeSearchText(value);
      if (!fieldText) continue;
      const fieldCompact = fieldText.replace(/[-_\s,./]/g, '');

      for (const variant of variants) {
        let s = 0;
        if (fieldText === variant || fieldCompact === variant) {
          s = 120 * weight;
        } else if (fieldText.startsWith(variant) || fieldCompact.startsWith(variant)) {
          s = 80 * weight;
        } else {
          const words = fieldText.split(/[\s,/\-()]+/);
          if (words.some((w) => w.startsWith(variant))) {
            s = 60 * weight;
          } else if (fieldText.includes(variant) || fieldCompact.includes(variant)) {
            s = 35 * weight;
          } else if (variant.length >= 3 && isSubsequence(variant, fieldCompact)) {
            s = 12 * weight;
          }
        }
        if (s > tokenBest) {
          tokenBest = s;
          if (s > 0 && key) matchedFields.add(key);
        }
      }
    }

    if (tokenBest === 0) {
      // Multi-word queries still allow partial matches with a penalty if at least 1 token matched,
      // unless it's a single-token query which must match.
      if (tokens.length === 1) return { score: 0, matchedFields: [] };
    } else {
      totalScore += tokenBest;
    }
  }

  // Bonus if all tokens matched
  if (tokens.length > 1 && totalScore > 0) {
    const allMatchedBonus = tokens.every((rawToken) => {
      const variants = expandTokenVariants(rawToken);
      return weightedFields.some(({ value }) => {
        const ft = normalizeSearchText(value);
        const fc = ft.replace(/[-_\s,./]/g, '');
        return variants.some((v) => ft.includes(v) || fc.includes(v));
      });
    });
    if (allMatchedBonus) totalScore += 60;
  }

  return { score: totalScore, matchedFields: Array.from(matchedFields) };
}

export function searchAndRank(items, query, getWeightedFields) {
  const q = normalizeSearchText(query);
  if (!q) return items.map((item) => ({ item, score: 1, matchedFields: [] }));

  return items
    .map((item) => {
      const { score, matchedFields } = scoreRecord(q, getWeightedFields(item));
      return { item, score, matchedFields };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);
}

export function getBuyerWeightedFields(b) {
  return [
    { key: 'name', value: b.name, weight: 2.0 },
    { key: 'phone', value: b.phone, weight: 2.0 },
    { key: 'preferred_area', value: b.preferred_area, weight: 1.7 },
    { key: 'preferred_district', value: b.preferred_district, weight: 1.6 },
    { key: 'property_type', value: b.property_type, weight: 1.4 },
    { key: 'address', value: b.address, weight: 1.2 },
    { key: 'budget', value: b.budget ? String(b.budget) : '', weight: 1.1 },
    { key: 'notes', value: b.notes, weight: 0.9 },
  ];
}

export function getSellerWeightedFields(s) {
  return [
    { key: 'seller_name', value: s.seller_name, weight: 2.0 },
    { key: 'seller_phone', value: s.seller_phone, weight: 2.0 },
    { key: 'property_area', value: s.property_area, weight: 1.8 },
    { key: 'property_district', value: s.property_district, weight: 1.6 },
    { key: 'property_address', value: s.property_address, weight: 1.5 },
    { key: 'property_type', value: s.property_type, weight: 1.4 },
    { key: 'seller_address', value: s.seller_address, weight: 1.1 },
    { key: 'property_size', value: s.property_size, weight: 1.1 },
    { key: 'asking_price', value: s.asking_price ? String(s.asking_price) : '', weight: 1.1 },
    { key: 'notes', value: s.notes, weight: 0.9 },
  ];
}

export function getPurchasedWeightedFields(p) {
  return [
    { key: 'deed_number', value: p.deed_number, weight: 2.4 },
    { key: 'house_number', value: p.house_number, weight: 2.0 },
    { key: 'district', value: p.district, weight: 1.8 },
    { key: 'area', value: p.area, weight: 1.9 },
    { key: 'title', value: p.title, weight: 1.7 },
    { key: 'address', value: p.address, weight: 1.5 },
    { key: 'property_type', value: p.property_type, weight: 1.4 },
    { key: 'khatian_dag', value: p.khatian_dag, weight: 1.5 },
    { key: 'property_size', value: p.property_size, weight: 1.1 },
    { key: 'notes', value: p.notes, weight: 0.9 },
  ];
}
