export const ACCENT_TOKENS = [
  'marigold',
  'peach',
  'coral',
  'rose',
  'berry',
  'plum',
  'lavender',
  'sky',
  'ocean',
  'teal',
  'mint',
  'sage',
  'lime',
  'sand',
  'slate',
] as const;
export type AccentToken = (typeof ACCENT_TOKENS)[number];

/** Pastel backgrounds with dark text (every pair ≥ 6:1 contrast, well above WCAG AA). Order = picker order (warm → cool → neutral). */
export const ACCENT_COLORS: Readonly<Record<AccentToken, { bg: string; fg: string; label: string }>> = {
  marigold: { bg: '#F6C56F', fg: '#4A2E00', label: 'Marigold' },
  peach: { bg: '#F7C1A1', fg: '#4D2611', label: 'Peach' },
  coral: { bg: '#F4A99A', fg: '#4D1E16', label: 'Coral' },
  rose: { bg: '#EFB3B3', fg: '#4F2324', label: 'Rose' },
  berry: { bg: '#E3A3C4', fg: '#4A1532', label: 'Berry' },
  plum: { bg: '#C9A9D6', fg: '#3B2A3F', label: 'Plum' },
  lavender: { bg: '#CDC3EE', fg: '#2E2552', label: 'Lavender' },
  sky: { bg: '#A9C8E8', fg: '#16324D', label: 'Sky' },
  ocean: { bg: '#9DB8E8', fg: '#172B52', label: 'Ocean' },
  teal: { bg: '#93CFCB', fg: '#113A38', label: 'Teal' },
  mint: { bg: '#B5E3CF', fg: '#173B2C', label: 'Mint' },
  sage: { bg: '#A9CDBE', fg: '#1E3B30', label: 'Sage' },
  lime: { bg: '#CFE39A', fg: '#2E3A0E', label: 'Lime' },
  sand: { bg: '#E6D2B0', fg: '#3F3017', label: 'Sand' },
  slate: { bg: '#BFC8D2', fg: '#1F2A36', label: 'Slate' },
};

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export type CoupleOrigin = 'admin' | 'self';

export const APPROVAL_LABELS: Readonly<Record<ApprovalStatus, string>> = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
  suspended: 'Suspended',
};

/** Max people who can manage one couple profile (owner + partner + helpers). */
export const MAX_OWNERS = 4;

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
  origin: CoupleOrigin;
  ownerUids: string[];
  ownerEmails: string[];
  /** Admin-created couples from before Phase 2 have no field; they read as approved. */
  approvalStatus: ApprovalStatus;
  /** Note from the couple to the Naamkaran team (registration). */
  teamNote?: string;
  submittedAt: Date | null;
  resubmittedAt: Date | null;
  reviewedBy?: string;
  reviewedAt: Date | null;
  rejectReason?: string;
  welcomeNote?: string;
}

export type CoupleInput = Pick<
  Couple,
  'partner1Name' | 'partner2Name' | 'familyName' | 'email' | 'phone' | 'city' | 'notes' | 'coverColor' | 'teamNote'
>;

export function coupleDisplayName(c: Pick<Couple, 'partner1Name' | 'partner2Name'>): string {
  return `${c.partner1Name.trim()} & ${c.partner2Name.trim()}`;
}
