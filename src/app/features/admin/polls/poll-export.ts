import { effectiveStatus, GENDER_LABELS, Poll, PollName, STATUS_LABELS, Vote } from '../../../core/models/poll.model';
import { relationShort } from '../../../core/models/relation.model';
import { formatDateTime } from '../../../core/utils/date-utils';
import { slugify } from '../../../core/utils/download';
import { computeTally } from '../../../core/utils/tally';
import { downloadXlsx } from '../../../core/utils/xlsx-export';

const REVEAL_LABELS: Readonly<Record<Poll['revealStatus'], string>> = {
  none: 'Not yet',
  scheduled: 'Scheduled',
  revealed: 'Revealed',
};

/**
 * Downloads one spreadsheet for a poll: a Summary tab, the Results (every name, ranked) and the
 * Voters (who picked what), straight from the live votes the family portal already has.
 * `round` (two-round polls): 'round 1' or 'final round', added to the file name and summary.
 */
export function downloadPollSpreadsheet(poll: Poll, names: readonly PollName[], votes: readonly Vote[], round = ''): void {
  const tally = computeTally(names, votes, true);
  const nameById = new Map(names.map((n) => [n.id, n.name]));
  const voters = [...votes].sort(
    (a, b) => (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0) || a.displayName.localeCompare(b.displayName),
  );
  const yesNo = (b: boolean): string => (b ? 'Yes' : 'No');

  downloadXlsx(`${slugify(poll.title)}${round ? '-' + slugify(round) : ''}-results.xlsx`, [
    {
      name: 'Summary',
      filter: false,
      headers: ['Poll', poll.title],
      rows: [
        ['Family', poll.coupleDisplayName],
        ...(round ? [['Round', round === 'round 1' ? 'Round 1' : 'Final round']] : []),
        ['Status', STATUS_LABELS[effectiveStatus(poll)]],
        ['Opens', formatDateTime(poll.opensAt)],
        ['Closes', formatDateTime(poll.closesAt)],
        ['Name reveal', REVEAL_LABELS[poll.revealStatus] + (poll.revealAt ? ` · ${formatDateTime(poll.revealAt)}` : '')],
        ['Voters', tally.totalVoters],
        ['Names on the poll', names.length],
        ['Votes cast for names', tally.rows.reduce((s, r) => s + r.votes, 0)],
        ['Downloaded', formatDateTime(new Date())],
      ],
    },
    {
      name: 'Results',
      headers: ['Rank', 'Name', 'Votes', '% of voters', 'Meaning', 'Origin', 'Gender', 'Matches syllables', 'Shown to voters', 'Added from'],
      rows: tally.rows.map((r) => [
        r.rank,
        r.name.name,
        r.votes,
        Math.round(r.pct * 10) / 10,
        r.name.meaning,
        r.name.origin,
        GENDER_LABELS[r.name.gender],
        yesNo(r.name.startsWithSyllable),
        yesNo(r.name.isActive),
        r.name.source === 'suggestion' ? 'Suggestion' : 'Family',
      ]),
    },
    {
      name: 'Voters',
      headers: ['Name', 'Relation', 'Email', 'Picks', 'Number of picks', 'Voted on', 'Changed on', 'How', 'Note'],
      rows: voters.map((v) => {
        const picks = v.nameIds.map((id) => nameById.get(id)).filter((n): n is string => !!n);
        return [
          v.displayName,
          v.relation ? relationShort(v.relation) : '',
          v.email,
          picks.join(', '),
          picks.length,
          formatDateTime(v.createdAt),
          formatDateTime(v.updatedAt),
          v.source === 'proxy' ? `Recorded by ${v.recordedByName || 'a host'}` : 'Signed in with Google',
          v.note,
        ];
      }),
    },
  ]);
}
