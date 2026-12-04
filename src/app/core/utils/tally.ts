import { PollName } from '../models/poll.model';

export interface TallyRow {
  name: PollName;
  votes: number;
  /** % of voters who picked this name (0–100). */
  pct: number;
  /**
   * Dense rank by vote count: names with the same count share a rank and the next count is the next
   * rank (5, 3, 3, 1 votes → 1, 2, 2, 3), so tied names get the same medal and no medal is skipped.
   */
  rank: number;
}

export interface Tally {
  rows: TallyRow[];
  totalVoters: number;
  byId: Map<string, TallyRow>;
}

/**
 * Counts votes per name from a list of `nameIds` arrays (votes or ballots).
 * Inactive names are excluded unless `includeInactive` is true.
 */
export function computeTally(
  names: readonly PollName[],
  ballots: readonly { nameIds: readonly string[] }[],
  includeInactive = false,
): Tally {
  const counts = new Map<string, number>();
  for (const b of ballots) {
    for (const id of new Set(b.nameIds)) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const totalVoters = ballots.length;
  const rows = names
    .filter((n) => includeInactive || n.isActive)
    .map<TallyRow>((name) => {
      const votes = counts.get(name.id) ?? 0;
      return { name, votes, pct: totalVoters ? (votes / totalVoters) * 100 : 0, rank: 0 };
    })
    .sort((a, b) => b.votes - a.votes || a.name.order - b.name.order || a.name.name.localeCompare(b.name.name));

  let prevVotes = -1;
  let rank = 0;
  for (const r of rows) {
    if (r.votes !== prevVotes) rank++;
    r.rank = rank;
    prevVotes = r.votes;
  }

  return { rows, totalVoters, byId: new Map(rows.map((r) => [r.name.id, r])) };
}

export function medal(rank: number, votes: number): string {
  if (votes <= 0) return '';
  return rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : '';
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]);
}
