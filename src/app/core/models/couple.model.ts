import { FamilyLimits } from './limits.model';
import type { CouplePrefs } from './family-prefs.model';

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

/** Hero background on the family's poll pages. */
export const PATTERNS = ['mandala', 'florals', 'stars', 'rangoli', 'plain'] as const;
export type PollPattern = (typeof PATTERNS)[number];
export const PATTERN_LABELS: Readonly<Record<PollPattern, string>> = {
  mandala: 'Mandala',
  florals: 'Florals',
  stars: 'Stars & moon',
  rangoli: 'Rangoli dots',
  plain: 'Plain',
};

/** Heading typeface on the family's poll pages. Script loads one extra web font, only when chosen. */
export const HEADING_FONTS = ['classic', 'modern', 'script'] as const;
export type HeadingFont = (typeof HEADING_FONTS)[number];
export const HEADING_FONT_LABELS: Readonly<Record<HeadingFont, string>> = {
  classic: 'Classic serif',
  modern: 'Modern sans',
  script: 'Elegant script',
};

/** How the family's poll pages look (couple setting, copied to each poll as `appearance`). */
export interface PollLook {
  /** Use the family's accent colour on poll pages (otherwise Naamkaran gold). */
  useAccent: boolean;
  pattern: PollPattern;
  headingFont: HeadingFont;
}
export const DEFAULT_LOOK: PollLook = { useAccent: false, pattern: 'mandala', headingFont: 'classic' };

/** Public snapshot of the family's look, written to each poll's `appearance` (field by field, so `hasCover` stays). */
export function appearanceFor(couple: { coverColor: AccentToken; pollLook?: PollLook }): {
  accent: AccentToken | null;
  pattern: PollPattern;
  headingFont: HeadingFont;
} {
  const look = couple.pollLook ?? DEFAULT_LOOK;
  return { accent: look.useAccent ? couple.coverColor : null, pattern: look.pattern, headingFont: look.headingFont };
}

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
  /** Polls created (B17 counter; missing on older couples = 0 until an admin recounts). */
  pollCount: number;
  /** Admin overrides of the default limits (B17). */
  limits?: Partial<FamilyLimits>;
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
  /** Missing on couples from before Phase 4: poll pages look as before. */
  pollLook?: PollLook;
  /** Family settings (poll defaults, suggestions, reveal). Missing = today's behaviour. */
  prefs?: CouplePrefs;
}

export type CoupleInput = Pick<
  Couple,
  'partner1Name' | 'partner2Name' | 'familyName' | 'email' | 'phone' | 'city' | 'notes' | 'coverColor' | 'teamNote' | 'pollLook'
>;

export function coupleDisplayName(c: Pick<Couple, 'partner1Name' | 'partner2Name'>): string {
  return `${c.partner1Name.trim()} & ${c.partner2Name.trim()}`;
}
