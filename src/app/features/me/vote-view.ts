import { SEX_LABELS } from '../../core/models/baby.model';
import { isPollAcceptingVotes, isRevealLive } from '../../core/models/poll.model';
import { VoteCardData } from '../../core/services/my-activity.service';
import { formatDate } from '../../core/utils/date-utils';
import { nameKey } from '../../core/utils/name-utils';
import { computeTally, medal } from '../../core/utils/tally';

export type VoteStatus = 'open' | 'paused' | 'closed' | 'revealed' | 'gone';

export interface PickView {
  name: string;
  medal: string;
  removed: boolean;
  won: boolean;
}

export interface VoteView {
  pollId: string;
  couple: string;
  coupleKey: string;
  title: string;
  baby: string;
  status: VoteStatus;
  statusLabel: string;
  statusIcon: string;
  /** "Closes in 2 days" / "Reveal on 12 Dec" … */
  timing: string;
  /** Closes within 24 hours. */
  urgent: boolean;
  picks: PickView[];
  /** Picks can't be shown (poll paused: its names are hidden). */
  picksHidden: boolean;
  votedAt: string;
  changedAt: string;
  canChange: boolean;
  resultsVisible: boolean;
  finalName: string | null;
  won: boolean;
  isHost: boolean;
  /** Where the whole card leads. */
  link: string[];
  sortAt: number;
}

const STATUS: Record<VoteStatus, { label: string; icon: string }> = {
  open: { label: 'Open', icon: 'radio_button_checked' },
  paused: { label: 'Paused', icon: 'pause_circle' },
  closed: { label: 'Closed', icon: 'lock' },
  revealed: { label: 'Revealed', icon: 'auto_awesome' },
  gone: { label: 'Removed', icon: 'block' },
};

/** Order of groups on the page: things you can still act on first. */
export const STATUS_ORDER: Record<VoteStatus, number> = { open: 0, revealed: 1, closed: 2, paused: 3, gone: 4 };

const DAY = 86_400_000;

export function toVoteView(d: VoteCardData, now: number, ownedCoupleId: string | null): VoteView {
  const { vote, poll, names, ballots, reveal } = d;
  const voted = vote.createdAt ?? null;
  const changed = vote.updatedAt ?? null;
  const base = {
    pollId: vote.pollId,
    votedAt: voted ? formatDate(voted, { day: 'numeric', month: 'short' }) : 'Just now',
    changedAt: changed ? formatDate(changed, { day: 'numeric', month: 'short' }) : '',
    sortAt: (changed ?? voted)?.getTime() ?? now,
  };

  if (!poll) {
    return {
      ...base,
      couple: 'Unavailable poll',
      coupleKey: '~',
      title: 'This poll is no longer available',
      baby: '',
      status: 'gone',
      statusLabel: STATUS.gone.label,
      statusIcon: STATUS.gone.icon,
      timing: '',
      urgent: false,
      picks: [],
      picksHidden: true,
      canChange: false,
      resultsVisible: false,
      finalName: null,
      won: false,
      isHost: false,
      link: [],
    };
  }

  const status: VoteStatus = isRevealLive(poll, now)
    ? 'revealed'
    : poll.status === 'draft'
      ? 'paused'
      : poll.status === 'closed' || (!!poll.closesAt && poll.closesAt.getTime() <= now)
        ? 'closed'
        : 'open';

  // Picks with medals (when this voter can see results) and "won" for the revealed name.
  const finalKey = reveal?.finalName ? nameKey(reveal.finalName) : null;
  const tally = names && ballots ? computeTally(names, ballots) : null;
  const byId = new Map((names ?? []).map((n) => [n.id, n]));
  const picks: PickView[] = names
    ? vote.nameIds.map((id) => {
        const n = byId.get(id);
        const row = tally?.byId.get(id);
        return {
          name: n?.name ?? 'Removed name',
          medal: row ? medal(row.rank, row.votes) : '',
          removed: !n || !n.isActive,
          won: !!n && !!finalKey && nameKey(n.name) === finalKey,
        };
      })
    : [];

  let timing = '';
  let urgent = false;
  if (status === 'open' && poll.closesAt) {
    const left = poll.closesAt.getTime() - now;
    urgent = left < DAY;
    timing = `Closes in ${timeLeft(left)}`;
  } else if (status === 'open') {
    timing = 'Open for votes';
  } else if (status === 'closed' && poll.revealStatus === 'scheduled' && poll.revealAt) {
    timing = `Name reveal on ${formatDate(poll.revealAt, { day: 'numeric', month: 'short' })}`;
  } else if (status === 'closed') {
    timing = 'Voting has ended';
  } else if (status === 'paused') {
    timing = 'Paused by the family';
  }

  const sex = poll.babySex === 'unspecified' ? 'Our little one' : `Baby ${SEX_LABELS[poll.babySex].toLowerCase()}`;
  const born = poll.babyDob && poll.display.showDob ? ` · born ${formatDate(poll.babyDob, { day: 'numeric', month: 'short' })}` : '';
  const baby = poll.babyNickname ? `“${poll.babyNickname}” · ${sex}${born}` : `${sex}${born}`;

  return {
    ...base,
    couple: poll.coupleDisplayName || 'A family',
    coupleKey: poll.coupleId || poll.coupleDisplayName,
    title: poll.title,
    baby,
    status,
    statusLabel: STATUS[status].label,
    statusIcon: STATUS[status].icon,
    timing,
    urgent,
    picks,
    picksHidden: !names,
    canChange: isPollAcceptingVotes(poll, now) && poll.allowVoteChange,
    resultsVisible: !!ballots,
    finalName: reveal?.finalName ?? null,
    won: picks.some((p) => p.won),
    isHost: !!ownedCoupleId && poll.coupleId === ownedCoupleId,
    link: status === 'revealed' ? ['/p', poll.id, 'reveal'] : ['/p', poll.id],
  };
}

/** 3 days / 5 hours / 40 min. */
function timeLeft(ms: number): string {
  const days = Math.floor(ms / DAY);
  if (days >= 1) return `${days} ${days === 1 ? 'day' : 'days'}`;
  const hours = Math.floor(ms / 3_600_000);
  if (hours >= 1) return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  return `${Math.max(1, Math.ceil(ms / 60_000))} min`;
}
