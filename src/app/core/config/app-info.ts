/** Shown in the footer and on the About page. Edit here to change what visitors see. */
export const APP_INFO = {
  name: 'Naamkaran',
  tagline: 'Family baby-name polls',
  /** First year of the copyright notice ("© 2026" or "© 2026–2027"). */
  since: 2026,
  /**
   * Public contact for privacy requests and complaints, shown on the Privacy and Terms pages.
   * Leave empty to point people to "Send feedback" and the About page instead.
   */
  contactEmail: '',
  /** Date the Privacy policy and Terms last changed (shown on both pages). */
  legalUpdated: '5 December 2026',
} as const;

export const DEVELOPER = {
  name: 'Darshan Bangoria',
  role: 'Full stack developer',
  bio: 'I built Naamkaran so families can choose a baby name together: grandparents, cousins and friends all get a say, wherever they live.',
  /** Public links only. Leave a link empty ('') to hide it. */
  github: 'https://github.com/Darshan1821',
  linkedin: 'https://www.linkedin.com/in/darshanbangoria1821/',
  website: '',
} as const;

export function copyrightYears(now = new Date()): string {
  const y = now.getFullYear();
  return y > APP_INFO.since ? `${APP_INFO.since}–${y}` : `${APP_INFO.since}`;
}
