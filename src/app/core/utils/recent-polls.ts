/** Polls opened on this device (newest first), for "Recently viewed" in My votes. No Firebase needed. */
export interface RecentPoll {
  pollId: string;
  title: string;
  couple: string;
  baby: string;
  viewedAt: number;
}

const KEY = 'nk-recent-polls';
const MAX = 20;

export function readRecentPolls(): RecentPoll[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    if (!Array.isArray(raw)) return [];
    return raw.filter(
      (r): r is RecentPoll =>
        !!r && typeof r === 'object' && typeof (r as RecentPoll).pollId === 'string' && typeof (r as RecentPoll).viewedAt === 'number',
    );
  } catch {
    return [];
  }
}

export function rememberPoll(entry: Omit<RecentPoll, 'viewedAt'>): void {
  try {
    const list = [{ ...entry, viewedAt: Date.now() }, ...readRecentPolls().filter((r) => r.pollId !== entry.pollId)];
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
  } catch {
    /* storage unavailable */
  }
}

export function forgetPoll(pollId: string): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(readRecentPolls().filter((r) => r.pollId !== pollId)));
  } catch {
    /* storage unavailable */
  }
}

/** True when Firebase has a saved session on this device (lets the landing page skip loading Firebase). */
export function hasStoredSession(): boolean {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      if (localStorage.key(i)?.startsWith('firebase:authUser:')) return true;
    }
  } catch {
    /* storage unavailable */
  }
  return false;
}
