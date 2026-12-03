export const ACCENT_TOKENS = ['marigold', 'rose', 'sage', 'sky', 'plum', 'peach'] as const;
export type AccentToken = (typeof ACCENT_TOKENS)[number];

export const ACCENT_COLORS: Readonly<Record<AccentToken, { bg: string; fg: string; label: string }>> = {
  marigold: { bg: '#F6C56F', fg: '#4A2E00', label: 'Marigold' },
  rose: { bg: '#EFB3B3', fg: '#4F2324', label: 'Rose' },
  sage: { bg: '#A9CDBE', fg: '#1E3B30', label: 'Sage' },
  sky: { bg: '#A9C8E8', fg: '#16324D', label: 'Sky' },
  plum: { bg: '#C9A9D6', fg: '#3B2A3F', label: 'Plum' },
  peach: { bg: '#F7C1A1', fg: '#4D2611', label: 'Peach' },
};

export interface Couple {
  id: string;
  partner1Name: string;
  partner2Name: string;
  familyName?: string;
  email?: string;
  phone?: string;
  city?: string;
  notes?: string;
  coverColor: AccentToken;
  babyCount: number;
  createdAt: Date | null;
  updatedAt: Date | null;
  createdBy: string;
}

export type CoupleInput = Pick<
  Couple,
  'partner1Name' | 'partner2Name' | 'familyName' | 'email' | 'phone' | 'city' | 'notes' | 'coverColor'
>;

export function coupleDisplayName(c: Pick<Couple, 'partner1Name' | 'partner2Name'>): string {
  return `${c.partner1Name.trim()} & ${c.partner2Name.trim()}`;
}
