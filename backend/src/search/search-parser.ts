import type { KeywordKind } from './search.entity';

export interface KeywordMeaning {
  kind: KeywordKind;
  value: string;
}

/** What we understood from the free text. Explicit filters from the app always win over these. */
export interface ParsedQuery {
  categories?: string[];
  listingType?: 'rent' | 'sale';
  gender?: 'male' | 'female';
  foodIncluded?: boolean;
  furnishing?: string;
  amenities?: string[];
  city?: string;
  bhk?: number[];
  minPrice?: number;
  maxPrice?: number;
  noBrokerage?: boolean;
  ownerOnly?: boolean;
  verifiedOnly?: boolean;
  sort?: string;
  /** Words still to be matched against title / place / tags (spelling mistakes allowed). */
  terms: string[];
}

const MULTIPLIER: Record<string, number> = {
  k: 1_000, hazar: 1_000, hajar: 1_000, hazaar: 1_000, thousand: 1_000, 'हज़ार': 1_000, 'हजार': 1_000,
  l: 1_00_000, lakh: 1_00_000, lac: 1_00_000, lacs: 1_00_000, lakhs: 1_00_000, 'लाख': 1_00_000,
  cr: 1_00_00_000, crore: 1_00_00_000, crores: 1_00_00_000, 'करोड़': 1_00_00_000,
};
const MAX_WORDS = ['under', 'below', 'upto', 'within', 'max', 'maximum', 'tak', 'less', 'budget', 'andar', 'तक', 'कम'];
const MIN_WORDS = ['above', 'over', 'min', 'minimum', 'more', 'from', 'zyada', 'jyada', 'ऊपर', 'ज़्यादा'];

/** Lower case; keep Hindi letters, digits and a few joiners; everything else becomes a space. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/₹|rs\.?|inr|rupees?|rupaye/g, ' ')
    .replace(/[^a-z0-9ऀ-ॿ.\-&\s]/g, ' ')
    .replace(/(\d),(\d)/g, '$1$2')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Turns "boys pg talwandi with food under 8k" into
 * { categories: [pg], gender: male, foodIncluded: true, maxPrice: 8000, terms: [talwandi] }.
 */
export function parseQuery(raw: string, dict: Map<string, KeywordMeaning>): ParsedQuery {
  const out: ParsedQuery = { terms: [] };
  let text = ` ${normalize(raw)} `;

  // "2bhk", "2 bhk", "1rk"
  text = text.replace(/\b(\d)\s*bhk\b/g, (_m, n: string) => {
    out.bhk = [...(out.bhk ?? []), Number(n)];
    return ' ';
  });
  text = text.replace(/\b1\s*rk\b/g, () => {
    out.categories = [...new Set([...(out.categories ?? []), 'room'])];
    return ' ';
  });
  // "2 sharing", "3 seater": not a search filter yet, just drop so it does not block results
  text = text.replace(/\b\d\s*(sharing|seater|share)\b/g, ' ');

  // Prices: "under 8k", "8000 tak", "15 hazar", "50 lakh", "above 5000"
  const tokens = text.trim().split(' ').filter(Boolean);
  const used = new Set<number>();
  for (let i = 0; i < tokens.length; i++) {
    const m = tokens[i].match(/^(\d+(?:\.\d+)?)(k|l|cr|lakh|lac)?$/);
    if (!m) continue;
    let value = Number(m[1]);
    let unit = m[2];
    if (!unit && tokens[i + 1] && MULTIPLIER[tokens[i + 1]]) {
      unit = tokens[i + 1];
      used.add(i + 1);
    }
    if (unit) value *= MULTIPLIER[unit];
    if (value < 500) continue; // "2", "3" alone are not prices
    const before = tokens.slice(Math.max(0, i - 2), i);
    const after = tokens.slice(i + 1, i + 3);
    const isMin = [...before, ...after].some((w) => MIN_WORDS.includes(w));
    if (isMin) out.minPrice = Math.round(value);
    else out.maxPrice = Math.round(value);
    used.add(i);
    [...before, ...after].forEach((w) => {
      if (MAX_WORDS.includes(w) || MIN_WORDS.includes(w) || w === 'se' || w === 'than') {
        const idx = tokens.indexOf(w, Math.max(0, i - 2));
        if (idx >= 0 && Math.abs(idx - i) <= 2) used.add(idx);
      }
    });
  }

  // Dictionary words, longest phrase first (3 words, then 2, then 1)
  for (const size of [3, 2, 1]) {
    for (let i = 0; i + size <= tokens.length; i++) {
      if (Array.from({ length: size }, (_, k) => i + k).some((k) => used.has(k))) continue;
      const phrase = tokens.slice(i, i + size).join(' ');
      const meaning = dict.get(phrase);
      if (!meaning) continue;
      for (let k = i; k < i + size; k++) used.add(k);
      apply(out, meaning);
    }
  }

  for (let i = 0; i < tokens.length; i++) {
    if (used.has(i)) continue;
    const w = tokens[i];
    if (w.length < 2 || MAX_WORDS.includes(w) || MIN_WORDS.includes(w) || /^\d+$/.test(w)) continue;
    out.terms.push(w);
  }
  out.terms = [...new Set(out.terms)].slice(0, 6);
  return out;
}

function apply(out: ParsedQuery, m: KeywordMeaning) {
  switch (m.kind) {
    case 'category': out.categories = [...new Set([...(out.categories ?? []), m.value])]; break;
    case 'listing': out.listingType = m.value as 'rent' | 'sale'; break;
    case 'gender': out.gender = m.value as 'male' | 'female'; break;
    case 'food': out.foodIncluded = true; break;
    case 'furnishing': out.furnishing = m.value; break;
    case 'amenity': out.amenities = [...new Set([...(out.amenities ?? []), m.value])]; break;
    case 'city': out.city = m.value; break;
    case 'flag':
      if (m.value === 'noBrokerage') out.noBrokerage = true;
      if (m.value === 'ownerOnly') out.ownerOnly = true;
      if (m.value === 'verifiedOnly') out.verifiedOnly = true;
      break;
    case 'sort': out.sort = m.value; break;
    case 'synonym': out.terms.push(...m.value.split(' ')); break;
    case 'stop': break;
  }
}
