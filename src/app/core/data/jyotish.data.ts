/**
 * Static Jyotish reference data: Rashi (moon sign) → Nakshatra padas → starting syllables.
 * Canonical keys are lowercase English transliterations; labels are for display.
 */

export type Pada = 1 | 2 | 3 | 4;
export const PADAS: readonly Pada[] = [1, 2, 3, 4];

export type RashiKey =
  | 'mesha'
  | 'vrishabha'
  | 'mithuna'
  | 'karka'
  | 'simha'
  | 'kanya'
  | 'tula'
  | 'vrishchika'
  | 'dhanu'
  | 'makara'
  | 'kumbha'
  | 'meena';

export type NakshatraKey =
  | 'ashwini'
  | 'bharani'
  | 'krittika'
  | 'rohini'
  | 'mrigashira'
  | 'ardra'
  | 'punarvasu'
  | 'pushya'
  | 'ashlesha'
  | 'magha'
  | 'purva-phalguni'
  | 'uttara-phalguni'
  | 'hasta'
  | 'chitra'
  | 'swati'
  | 'vishakha'
  | 'anuradha'
  | 'jyeshtha'
  | 'mula'
  | 'purva-ashadha'
  | 'uttara-ashadha'
  | 'shravana'
  | 'dhanishta'
  | 'shatabhisha'
  | 'purva-bhadrapada'
  | 'uttara-bhadrapada'
  | 'revati';

export interface RashiInfo {
  key: RashiKey;
  name: string;
  western: string;
  /** e.g. "Mesha (Aries)" */
  label: string;
}

export interface NakshatraInfo {
  key: NakshatraKey;
  number: number;
  label: string;
  /** Syllables for padas 1–4. Alternatives are separated with " / " (e.g. Shravana). */
  padas: readonly [string, string, string, string];
}

const rashi = (key: RashiKey, name: string, western: string): RashiInfo => ({
  key,
  name,
  western,
  label: `${name} (${western})`,
});

export const RASHIS: readonly RashiInfo[] = [
  rashi('mesha', 'Mesha', 'Aries'),
  rashi('vrishabha', 'Vrishabha', 'Taurus'),
  rashi('mithuna', 'Mithuna', 'Gemini'),
  rashi('karka', 'Karka', 'Cancer'),
  rashi('simha', 'Simha', 'Leo'),
  rashi('kanya', 'Kanya', 'Virgo'),
  rashi('tula', 'Tula', 'Libra'),
  rashi('vrishchika', 'Vrishchika', 'Scorpio'),
  rashi('dhanu', 'Dhanu', 'Sagittarius'),
  rashi('makara', 'Makara', 'Capricorn'),
  rashi('kumbha', 'Kumbha', 'Aquarius'),
  rashi('meena', 'Meena', 'Pisces'),
];

export const NAKSHATRAS: readonly NakshatraInfo[] = [
  { key: 'ashwini', number: 1, label: 'Ashwini', padas: ['Chu', 'Che', 'Cho', 'La'] },
  { key: 'bharani', number: 2, label: 'Bharani', padas: ['Li', 'Lu', 'Le', 'Lo'] },
  { key: 'krittika', number: 3, label: 'Krittika', padas: ['A', 'I', 'U', 'E'] },
  { key: 'rohini', number: 4, label: 'Rohini', padas: ['O', 'Va', 'Vi', 'Vu'] },
  { key: 'mrigashira', number: 5, label: 'Mrigashira', padas: ['Ve', 'Vo', 'Ka', 'Ki'] },
  { key: 'ardra', number: 6, label: 'Ardra', padas: ['Ku', 'Gha', 'Ng', 'Chha'] },
  { key: 'punarvasu', number: 7, label: 'Punarvasu', padas: ['Ke', 'Ko', 'Ha', 'Hi'] },
  { key: 'pushya', number: 8, label: 'Pushya', padas: ['Hu', 'He', 'Ho', 'Da'] },
  { key: 'ashlesha', number: 9, label: 'Ashlesha', padas: ['Di', 'Du', 'De', 'Do'] },
  { key: 'magha', number: 10, label: 'Magha', padas: ['Ma', 'Mi', 'Mu', 'Me'] },
  { key: 'purva-phalguni', number: 11, label: 'Purva Phalguni', padas: ['Mo', 'Ta', 'Ti', 'Tu'] },
  { key: 'uttara-phalguni', number: 12, label: 'Uttara Phalguni', padas: ['Te', 'To', 'Pa', 'Pi'] },
  { key: 'hasta', number: 13, label: 'Hasta', padas: ['Pu', 'Sha', 'Na', 'Tha'] },
  { key: 'chitra', number: 14, label: 'Chitra', padas: ['Pe', 'Po', 'Ra', 'Ri'] },
  { key: 'swati', number: 15, label: 'Swati', padas: ['Ru', 'Re', 'Ro', 'Ta'] },
  { key: 'vishakha', number: 16, label: 'Vishakha', padas: ['Ti', 'Tu', 'Te', 'To'] },
  { key: 'anuradha', number: 17, label: 'Anuradha', padas: ['Na', 'Ni', 'Nu', 'Ne'] },
  { key: 'jyeshtha', number: 18, label: 'Jyeshtha', padas: ['No', 'Ya', 'Yi', 'Yu'] },
  { key: 'mula', number: 19, label: 'Mula', padas: ['Ye', 'Yo', 'Bha', 'Bhi'] },
  { key: 'purva-ashadha', number: 20, label: 'Purva Ashadha', padas: ['Bhu', 'Dha', 'Pha', 'Dha'] },
  { key: 'uttara-ashadha', number: 21, label: 'Uttara Ashadha', padas: ['Bhe', 'Bho', 'Ja', 'Ji'] },
  {
    key: 'shravana',
    number: 22,
    label: 'Shravana',
    padas: ['Ju / Khi', 'Je / Khu', 'Jo / Khe', 'Gha / Kho'],
  },
  { key: 'dhanishta', number: 23, label: 'Dhanishta', padas: ['Ga', 'Gi', 'Gu', 'Ge'] },
  { key: 'shatabhisha', number: 24, label: 'Shatabhisha', padas: ['Go', 'Sa', 'Si', 'Su'] },
  { key: 'purva-bhadrapada', number: 25, label: 'Purva Bhadrapada', padas: ['Se', 'So', 'Da', 'Di'] },
  { key: 'uttara-bhadrapada', number: 26, label: 'Uttara Bhadrapada', padas: ['Du', 'Tha', 'Jha', 'Gya'] },
  { key: 'revati', number: 27, label: 'Revati', padas: ['De', 'Do', 'Cha', 'Chi'] },
];

export interface NakshatraPadaRange {
  nakshatra: NakshatraKey;
  padas: readonly Pada[];
}

/** Which nakshatra padas fall inside each rashi. */
export const RASHI_PADA_MAP: Readonly<Record<RashiKey, readonly NakshatraPadaRange[]>> = {
  mesha: [
    { nakshatra: 'ashwini', padas: [1, 2, 3, 4] },
    { nakshatra: 'bharani', padas: [1, 2, 3, 4] },
    { nakshatra: 'krittika', padas: [1] },
  ],
  vrishabha: [
    { nakshatra: 'krittika', padas: [2, 3, 4] },
    { nakshatra: 'rohini', padas: [1, 2, 3, 4] },
    { nakshatra: 'mrigashira', padas: [1, 2] },
  ],
  mithuna: [
    { nakshatra: 'mrigashira', padas: [3, 4] },
    { nakshatra: 'ardra', padas: [1, 2, 3, 4] },
    { nakshatra: 'punarvasu', padas: [1, 2, 3] },
  ],
  karka: [
    { nakshatra: 'punarvasu', padas: [4] },
    { nakshatra: 'pushya', padas: [1, 2, 3, 4] },
    { nakshatra: 'ashlesha', padas: [1, 2, 3, 4] },
  ],
  simha: [
    { nakshatra: 'magha', padas: [1, 2, 3, 4] },
    { nakshatra: 'purva-phalguni', padas: [1, 2, 3, 4] },
    { nakshatra: 'uttara-phalguni', padas: [1] },
  ],
  kanya: [
    { nakshatra: 'uttara-phalguni', padas: [2, 3, 4] },
    { nakshatra: 'hasta', padas: [1, 2, 3, 4] },
    { nakshatra: 'chitra', padas: [1, 2] },
  ],
  tula: [
    { nakshatra: 'chitra', padas: [3, 4] },
    { nakshatra: 'swati', padas: [1, 2, 3, 4] },
    { nakshatra: 'vishakha', padas: [1, 2, 3] },
  ],
  vrishchika: [
    { nakshatra: 'vishakha', padas: [4] },
    { nakshatra: 'anuradha', padas: [1, 2, 3, 4] },
    { nakshatra: 'jyeshtha', padas: [1, 2, 3, 4] },
  ],
  dhanu: [
    { nakshatra: 'mula', padas: [1, 2, 3, 4] },
    { nakshatra: 'purva-ashadha', padas: [1, 2, 3, 4] },
    { nakshatra: 'uttara-ashadha', padas: [1] },
  ],
  makara: [
    { nakshatra: 'uttara-ashadha', padas: [2, 3, 4] },
    { nakshatra: 'shravana', padas: [1, 2, 3, 4] },
    { nakshatra: 'dhanishta', padas: [1, 2] },
  ],
  kumbha: [
    { nakshatra: 'dhanishta', padas: [3, 4] },
    { nakshatra: 'shatabhisha', padas: [1, 2, 3, 4] },
    { nakshatra: 'purva-bhadrapada', padas: [1, 2, 3] },
  ],
  meena: [
    { nakshatra: 'purva-bhadrapada', padas: [4] },
    { nakshatra: 'uttara-bhadrapada', padas: [1, 2, 3, 4] },
    { nakshatra: 'revati', padas: [1, 2, 3, 4] },
  ],
};

const RASHI_BY_KEY = new Map(RASHIS.map((r) => [r.key, r]));
const NAKSHATRA_BY_KEY = new Map(NAKSHATRAS.map((n) => [n.key, n]));

export function getRashi(key: string | null | undefined): RashiInfo | undefined {
  return key ? RASHI_BY_KEY.get(key as RashiKey) : undefined;
}

export function getNakshatra(key: string | null | undefined): NakshatraInfo | undefined {
  return key ? NAKSHATRA_BY_KEY.get(key as NakshatraKey) : undefined;
}

export function rashiLabel(key: string | null | undefined): string {
  return getRashi(key)?.label ?? '';
}

export function nakshatraLabel(key: string | null | undefined): string {
  return getNakshatra(key)?.label ?? '';
}

/** Nakshatras that fall (wholly or partly) inside a rashi. */
export function getNakshatrasForRashi(rashiKey: RashiKey | null | undefined): NakshatraInfo[] {
  if (!rashiKey) return [];
  return RASHI_PADA_MAP[rashiKey]
    .map((r) => NAKSHATRA_BY_KEY.get(r.nakshatra))
    .filter((n): n is NakshatraInfo => !!n);
}

/** Padas of a nakshatra that fall inside a rashi. */
export function getPadasFor(
  rashiKey: RashiKey | null | undefined,
  nakshatraKey: NakshatraKey | null | undefined,
): Pada[] {
  if (!rashiKey || !nakshatraKey) return [];
  const range = RASHI_PADA_MAP[rashiKey].find((r) => r.nakshatra === nakshatraKey);
  return range ? [...range.padas] : [];
}

function splitAlternatives(syllable: string): string[] {
  return syllable
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Case-insensitive de-duplication that keeps the first spelling seen. */
export function uniqueSyllables(list: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of list) {
    const k = s.trim().toLowerCase();
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(s.trim());
  }
  return out;
}

/**
 * Recommended starting syllables.
 * - With a pada → that pada's syllable (split into alternatives where present).
 * - Without a pada → syllables of every pada of the nakshatra that falls inside the rashi.
 */
export function getSyllables(
  rashiKey: RashiKey | null | undefined,
  nakshatraKey: NakshatraKey | null | undefined,
  pada?: Pada | null,
): string[] {
  const nak = getNakshatra(nakshatraKey);
  const validPadas = getPadasFor(rashiKey, nakshatraKey);
  if (!nak || validPadas.length === 0) return [];
  const padas = pada && validPadas.includes(pada) ? [pada] : validPadas;
  return uniqueSyllables(padas.flatMap((p) => splitAlternatives(nak.padas[p - 1])));
}

/** Returns the syllable a name starts with (longest match wins), or null. */
export function matchingSyllable(name: string, syllables: readonly string[]): string | null {
  const n = name.trim().toLowerCase();
  if (!n) return null;
  let best: string | null = null;
  for (const s of syllables) {
    const k = s.trim().toLowerCase();
    if (k && n.startsWith(k) && (!best || k.length > best.length)) best = s;
  }
  return best;
}

export function startsWithSyllable(name: string, syllables: readonly string[]): boolean {
  return matchingSyllable(name, syllables) !== null;
}
