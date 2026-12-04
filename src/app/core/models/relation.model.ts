/** How a voter is related to the family (optional, chosen by the voter). */
export const RELATIONS = [
  'nani',
  'nana',
  'dadi',
  'dada',
  'mama',
  'mami',
  'masi',
  'masa',
  'kaka',
  'kaki',
  'fai',
  'fua',
  'chacha',
  'chachi',
  'bua',
  'sibling',
  'cousin',
  'friend',
  'other',
] as const;
export type Relation = (typeof RELATIONS)[number];

export const RELATION_LABELS: Readonly<Record<Relation, string>> = {
  nani: 'Nani (mum’s mum)',
  nana: 'Nana (mum’s dad)',
  dadi: 'Dadi (dad’s mum)',
  dada: 'Dada (dad’s dad)',
  mama: 'Mama (mum’s brother)',
  mami: 'Mami',
  masi: 'Masi (mum’s sister)',
  masa: 'Masa',
  kaka: 'Kaka (dad’s brother)',
  kaki: 'Kaki',
  fai: 'Fai (dad’s sister)',
  fua: 'Fua',
  chacha: 'Chacha',
  chachi: 'Chachi',
  bua: 'Bua',
  sibling: 'Brother / sister',
  cousin: 'Cousin',
  friend: 'Family friend',
  other: 'Other',
};

/** Short label for tags ("Nani"). */
export function relationShort(r: Relation | undefined | null): string {
  if (!r) return '';
  return RELATION_LABELS[r].split(' (')[0];
}

export function isRelation(v: unknown): v is Relation {
  return typeof v === 'string' && (RELATIONS as readonly string[]).includes(v);
}
