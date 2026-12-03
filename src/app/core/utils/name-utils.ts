import { NameGender, PollNameInput } from '../models/poll.model';

/** Letters (any script), combining marks, spaces, hyphens and apostrophes; 2–40 characters. */
export const NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M} '’-]{1,39}$/u;

export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

export function nameKey(name: string): string {
  return normalizeName(name).toLowerCase();
}

/** Capitalises the first letter of each word, leaving the rest as typed. */
export function tidyName(name: string): string {
  return normalizeName(name)
    .split(' ')
    .map((w) => (w ? w[0].toLocaleUpperCase('en-IN') + w.slice(1) : w))
    .join(' ');
}

/**
 * Parses bulk-pasted names: one per line, optionally "Name - meaning" (also –, —, :).
 */
export function parseBulkNames(text: string, defaultGender: NameGender): PollNameInput[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const m = line.match(/^(.+?)\s*(?:\s[-–—]\s|:)\s*(.+)$/);
      const name = tidyName(m ? m[1] : line);
      const meaning = m ? m[2].trim() : undefined;
      return { name, meaning, gender: defaultGender };
    })
    .filter((n) => n.name.length >= 1);
}

/** Masks an email for activity feeds: "priya@gmail.com" → "pri…@gmail.com" */
export function maskEmail(email: string): string {
  const [user, domain] = email.split('@');
  if (!domain) return email;
  return `${user.slice(0, 3)}…@${domain}`;
}

export function firstName(displayName: string | null | undefined): string {
  return (displayName ?? '').trim().split(/\s+/)[0] ?? '';
}
