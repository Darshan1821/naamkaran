import { NakshatraKey, Pada, RashiKey } from '../data/jyotish.data';

export type BabySex = 'male' | 'female' | 'unspecified';
export type BabyStatus = 'naming' | 'named';

export interface Baby {
  id: string;
  coupleId: string;
  nickname?: string;
  sex: BabySex;
  dob: Date;
  /** 'HH:mm', 24h */
  tob: string;
  placeOfBirth?: string;
  rashi: RashiKey;
  nakshatra: NakshatraKey;
  pada?: Pada | null;
  computedSyllables: string[];
  finalSyllables: string[];
  finalName?: string;
  status: BabyStatus;
  photoUrl?: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export type BabyInput = Omit<Baby, 'id' | 'coupleId' | 'createdAt' | 'updatedAt'>;

export const SEX_LABELS: Readonly<Record<BabySex, string>> = {
  male: 'Boy',
  female: 'Girl',
  unspecified: 'Baby',
};

export const SEX_ICONS: Readonly<Record<BabySex, string>> = {
  male: 'male',
  female: 'female',
  unspecified: 'child_care',
};

export function babyLabel(b: Pick<Baby, 'nickname' | 'sex' | 'dob'>): string {
  if (b.nickname?.trim()) return b.nickname.trim();
  const d = b.dob.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  return `${SEX_LABELS[b.sex]} · born ${d}`;
}
