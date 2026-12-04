import { Guess } from '../models/keepsake.model';
import { PollName, Suggestion, Vote } from '../models/poll.model';
import { Relation } from '../models/relation.model';
import { formatDate } from './date-utils';
import { computeTally } from './tally';

/** Which side of the family a relation belongs to (from the relation labels: mum's / dad's). */
export type FamilySide = 'mum' | 'dad' | 'siblings' | 'friends' | 'unknown';

const SIDE_OF: Readonly<Record<Relation, FamilySide>> = {
  nani: 'mum',
  nana: 'mum',
  mama: 'mum',
  mami: 'mum',
  masi: 'mum',
  masa: 'mum',
  dadi: 'dad',
  dada: 'dad',
  kaka: 'dad',
  kaki: 'dad',
  fai: 'dad',
  fua: 'dad',
  chacha: 'dad',
  chachi: 'dad',
  bua: 'dad',
  sibling: 'siblings',
  cousin: 'siblings',
  friend: 'friends',
  other: 'unknown',
};

export const SIDE_ORDER: readonly FamilySide[] = ['mum', 'dad', 'siblings', 'friends', 'unknown'];
export const SIDE_LABELS: Readonly<Record<FamilySide, string>> = {
  mum: 'Mum’s side',
  dad: 'Dad’s side',
  siblings: 'Siblings & cousins',
  friends: 'Friends',
  unknown: 'Didn’t say',
};

export function sideOf(r: Relation | undefined): FamilySide {
  return r ? SIDE_OF[r] : 'unknown';
}

export interface SideFavourite {
  name: string;
  votes: number;
  /** % of this side's voters who picked it. */
  pct: number;
}

export interface SideStat {
  side: FamilySide;
  label: string;
  voters: number;
  top: SideFavourite[];
}

export interface Highlight {
  icon: string;
  text: string;
}

export interface PollInsights {
  sides: SideStat[];
  highlights: Highlight[];
  turnout: {
    voters: number;
    last24h: number;
    changed: number;
    recorded: number;
    avgPicks: number;
    /** % of voters who said how they're related. */
    saidRelation: number;
    peakDay: { label: string; count: number } | null;
  };
  suggestions: {
    total: number;
    approved: number;
    rejected: number;
    pending: number;
    /** % of all picks that went to names the family added from suggestions. */
    pickShare: number;
    best: { name: string; rank: number; votes: number } | null;
  } | null;
  guesses: { total: number; top: { name: string; count: number }[] } | null;
}

/** Fewest voters on a side before we say "loved" (a single vote isn't a trend). */
const MIN_SIDE_VOTERS = 2;

function uniqueLeader(top: readonly SideFavourite[]): SideFavourite | null {
  const [a, b] = top;
  return a && a.votes > 0 && (!b || a.votes > b.votes) ? a : null;
}

/**
 * Family-only insights for one poll, computed from data the family portal already has:
 * votes (with relations), names, suggestions and, when the game runs, guesses.
 */
export function computeInsights(
  names: readonly PollName[],
  votes: readonly Vote[],
  suggestions: readonly Suggestion[] | null,
  guesses: readonly Guess[] | null,
  now = Date.now(),
): PollInsights {
  const overall = computeTally(names, votes, true);

  // ---- By family side ----
  const bySide = new Map<FamilySide, Vote[]>();
  for (const v of votes) {
    const s = sideOf(v.relation);
    bySide.set(s, [...(bySide.get(s) ?? []), v]);
  }
  const sides: SideStat[] = SIDE_ORDER.filter((s) => bySide.has(s)).map((side) => {
    const list = bySide.get(side) ?? [];
    const t = computeTally(names, list, true);
    return {
      side,
      label: SIDE_LABELS[side],
      voters: list.length,
      top: t.rows
        .filter((r) => r.votes > 0)
        .slice(0, 3)
        .map((r) => ({ name: r.name.name, votes: r.votes, pct: r.pct })),
    };
  });

  // ---- Turnout ----
  const dayCounts = new Map<string, { date: Date; count: number }>();
  for (const v of votes) {
    if (!v.createdAt) continue;
    const key = v.createdAt.toDateString();
    const cur = dayCounts.get(key) ?? { date: v.createdAt, count: 0 };
    cur.count++;
    dayCounts.set(key, cur);
  }
  const peak = [...dayCounts.values()].sort((a, b) => b.count - a.count)[0];
  const turnout = {
    voters: votes.length,
    last24h: votes.filter((v) => v.createdAt && now - v.createdAt.getTime() < 86_400_000).length,
    changed: votes.filter((v) => !!v.updatedAt).length,
    recorded: votes.filter((v) => v.source === 'proxy').length,
    avgPicks: votes.length ? votes.reduce((s, v) => s + v.nameIds.length, 0) / votes.length : 0,
    saidRelation: votes.length ? (votes.filter((v) => !!v.relation).length / votes.length) * 100 : 0,
    peakDay: peak && dayCounts.size > 1 ? { label: formatDate(peak.date, { weekday: 'short', day: 'numeric', month: 'short' }), count: peak.count } : null,
  };

  // ---- Suggestions ----
  let suggestionStats: PollInsights['suggestions'] = null;
  const fromSuggestions = overall.rows.filter((r) => r.name.source === 'suggestion');
  if ((suggestions && suggestions.length) || fromSuggestions.length) {
    const list = suggestions ?? [];
    const totalPicks = overall.rows.reduce((s, r) => s + r.votes, 0);
    const suggestedPicks = fromSuggestions.reduce((s, r) => s + r.votes, 0);
    const bestRow = fromSuggestions.find((r) => r.votes > 0) ?? null;
    suggestionStats = {
      total: list.length,
      approved: list.filter((s) => s.status === 'approved').length,
      rejected: list.filter((s) => s.status === 'rejected').length,
      pending: list.filter((s) => s.status === 'pending').length,
      pickShare: totalPicks ? (suggestedPicks / totalPicks) * 100 : 0,
      best: bestRow ? { name: bestRow.name.name, rank: bestRow.rank, votes: bestRow.votes } : null,
    };
  }

  // ---- Guesses ----
  let guessStats: PollInsights['guesses'] = null;
  if (guesses && guesses.length) {
    const byId = new Map(names.map((n) => [n.id, n.name]));
    const counts = new Map<string, number>();
    for (const g of guesses) {
      const name = byId.get(g.nameId) ?? g.name;
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    guessStats = {
      total: guesses.length,
      top: [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name, count]) => ({ name, count })),
    };
  }

  // ---- Highlights, in plain words ----
  const highlights: Highlight[] = [];
  const leaderOf = (s: FamilySide): SideFavourite | null => {
    const st = sides.find((x) => x.side === s);
    return st && st.voters >= MIN_SIDE_VOTERS ? uniqueLeader(st.top) : null;
  };
  const mum = leaderOf('mum');
  const dad = leaderOf('dad');
  if (mum && dad && mum.name === dad.name) {
    highlights.push({ icon: 'handshake', text: `Both sides of the family agree on ${mum.name}.` });
  } else {
    if (mum && dad) highlights.push({ icon: 'compare_arrows', text: `Mum’s side leans ${mum.name}; dad’s side leans ${dad.name}.` });
    for (const side of ['mum', 'dad'] as const) {
      const l = side === 'mum' ? mum : dad;
      const st = sides.find((x) => x.side === side);
      if (l && st && l.pct >= 40 && !(mum && dad)) {
        highlights.push({ icon: 'favorite', text: `${SIDE_LABELS[side]} loved ${l.name}: ${l.votes} of ${st.voters} picked it.` });
      }
    }
  }
  for (const side of ['siblings', 'friends'] as const) {
    const l = leaderOf(side);
    const st = sides.find((x) => x.side === side);
    if (l && st && l.pct >= 40) highlights.push({ icon: 'favorite', text: `${SIDE_LABELS[side]} loved ${l.name}: ${l.votes} of ${st.voters} picked it.` });
  }

  const [first, second] = overall.rows;
  if (first && first.votes > 0 && votes.length >= 3) {
    const gap = first.votes - (second?.votes ?? 0);
    if (second && gap === 0) highlights.push({ icon: 'balance', text: `It’s a tie at the top: ${first.name.name} and ${second.name.name} have ${first.votes} votes each.` });
    else if (second && gap === 1) highlights.push({ icon: 'balance', text: `It’s close: ${first.name.name} leads ${second.name.name} by a single vote.` });
    else if (gap >= 3) highlights.push({ icon: 'emoji_events', text: `${first.name.name} is the clear favourite, ${gap} votes ahead.` });
  }

  if (guessStats && guessStats.top[0] && first && first.votes > 0) {
    const g = guessStats.top[0];
    highlights.push(
      g.name === first.name.name
        ? { icon: 'track_changes', text: `Votes and guesses agree: most people expect you to choose ${g.name}.` }
        : { icon: 'track_changes', text: `Most guests think you’ll pick ${g.name}, but the votes favour ${first.name.name}.` },
    );
  }
  if (suggestionStats?.best) {
    const b = suggestionStats.best;
    highlights.push({ icon: 'lightbulb', text: `${b.name}, a family suggestion, is #${b.rank} overall with ${b.votes} ${b.votes === 1 ? 'vote' : 'votes'}.` });
  }
  if (turnout.changed > 0) {
    highlights.push({ icon: 'edit', text: `${turnout.changed} ${turnout.changed === 1 ? 'person' : 'people'} changed their vote along the way.` });
  }
  const unpicked = overall.rows.filter((r) => r.name.isActive && r.votes === 0).length;
  if (votes.length >= 5 && unpicked > 0) {
    highlights.push({ icon: 'visibility_off', text: `${unpicked} ${unpicked === 1 ? 'name hasn’t' : 'names haven’t'} had a vote yet. You could hide ${unpicked === 1 ? 'it' : 'them'} to shorten the list.` });
  }
  if (turnout.last24h > 0 && turnout.last24h < votes.length) {
    highlights.push({ icon: 'schedule', text: `${turnout.last24h} ${turnout.last24h === 1 ? 'vote' : 'votes'} came in during the last 24 hours.` });
  }

  return { sides, highlights: highlights.slice(0, 7), turnout, suggestions: suggestionStats, guesses: guessStats };
}
