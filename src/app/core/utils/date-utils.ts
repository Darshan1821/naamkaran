export const LOCALE = 'en-IN';

export function formatDate(d: Date | null | undefined, opts?: Intl.DateTimeFormatOptions, locale = LOCALE): string {
  if (!d) return '';
  return d.toLocaleDateString(locale, opts ?? { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateTime(d: Date | null | undefined): string {
  if (!d) return '';
  return d.toLocaleString(LOCALE, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** 'HH:mm' (24h) → '2:05 pm' */
export function formatTob(tob: string | null | undefined): string {
  if (!tob) return '';
  const [h, m] = tob.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return tob;
  const d = new Date(2000, 0, 1, h, m);
  return d.toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' });
}

/** Date → 'HH:mm' (24h) */
export function toHHmm(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** 'HH:mm' → Date (today, at that time) for the timepicker */
export function fromHHmm(tob: string | null | undefined): Date | null {
  if (!tob) return null;
  const [h, m] = tob.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
}

/** Combine a date (from datepicker) and a time (from timepicker) into one Date. */
export function combineDateTime(date: Date | null, time: Date | null): Date | null {
  if (!date) return null;
  const d = new Date(date);
  if (time) d.setHours(time.getHours(), time.getMinutes(), 0, 0);
  else d.setHours(0, 0, 0, 0);
  return d;
}

export function endOfToday(): Date {
  const d = new Date();
  d.setHours(23, 59, 59, 999);
  return d;
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
}

export function countdownParts(target: Date, now = Date.now()): CountdownParts {
  const totalMs = Math.max(0, target.getTime() - now);
  const s = Math.floor(totalMs / 1000);
  return {
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
    totalMs,
  };
}

/** "2d 4h 13m" */
export function shortCountdown(target: Date, now = Date.now()): string {
  const p = countdownParts(target, now);
  if (p.totalMs <= 0) return 'now';
  if (p.days > 0) return `${p.days}d ${p.hours}h ${p.minutes}m`;
  if (p.hours > 0) return `${p.hours}h ${p.minutes}m`;
  if (p.minutes > 0) return `${p.minutes}m ${p.seconds}s`;
  return `${p.seconds}s`;
}

export function relativeTime(d: Date | null | undefined, now = Date.now()): string {
  if (!d) return 'just now';
  const diff = Math.round((now - d.getTime()) / 1000);
  if (diff < 45) return 'just now';
  const rtf = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto', style: 'short' });
  const mins = Math.round(diff / 60);
  if (mins < 60) return rtf.format(-mins, 'minute');
  const hours = Math.round(mins / 60);
  if (hours < 24) return rtf.format(-hours, 'hour');
  const days = Math.round(hours / 24);
  if (days < 30) return rtf.format(-days, 'day');
  return formatDate(d);
}
