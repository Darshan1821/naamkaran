import { inject, Injectable } from '@angular/core';
import {
  collection,
  deleteField,
  doc,
  getDocFromServer,
  getDocsFromServer,
  serverTimestamp,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { Observable } from 'rxjs';
import { matchingSyllable } from '../data/jyotish.data';
import { FIRESTORE } from '../firebase/firebase';
import { Guess, GUESS_NAMES_SHOWN } from '../models/keepsake.model';
import { GuessStats, Poll, PollName, Reveal, RevealInput, RevealStyle } from '../models/poll.model';
import { isPermissionDenied } from '../utils/error-messages';
import { guessConverter, revealConverter, pollNameConverter, voteConverter } from '../utils/firestore-converters';
import { ChunkedBatch, docData$ } from '../utils/firestore-rx';
import { nameKey } from '../utils/name-utils';
import { computeTally } from '../utils/tally';
import { AuditService } from './audit.service';
import { AuthService } from './auth.service';
import { PollsService } from './polls.service';

export type RevealStats = Omit<RevealInput, keyof RevealDetails>;

/** The vote numbers stored on reveal/main (runners-up only when the family shows them). */
function statsPayload(s: RevealStats, runnersUpOn: boolean): Record<string, unknown> {
  return {
    onBallot: s.onBallot,
    voteCount: s.voteCount,
    rank: s.rank ?? null,
    totalVoters: s.totalVoters,
    matchedSyllable: s.matchedSyllable ?? null,
    runnersUp: runnersUpOn ? (s.runnersUp ?? []).map((x) => ({ name: x.name, votes: x.votes })) : null,
    guesses: s.guesses ? { total: s.guesses.total, correct: s.guesses.correct, names: [...s.guesses.names] } : null,
  };
}

/** "Guess the name" tally: who picked the final name (matched on the name, so renames still count). */
export function guessStats(guesses: readonly Guess[], names: readonly PollName[], finalName: string): GuessStats {
  const key = nameKey(finalName);
  const byId = new Map(names.map((n) => [n.id, n]));
  const right = guesses
    .filter((g) => nameKey(byId.get(g.nameId)?.name ?? g.name) === key)
    .sort((a, b) => (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0));
  return { total: guesses.length, correct: right.length, names: right.slice(0, GUESS_NAMES_SHOWN).map((g) => g.displayName) };
}

function sameGuesses(a: GuessStats | null | undefined, b: GuessStats | null | undefined): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

/** True when the stored vote numbers no longer match `s` (the guess tally is compared separately). */
export function statsDiffer(r: Reveal, s: RevealStats, runnersUpOn: boolean): boolean {
  const stored = {
    onBallot: r.onBallot,
    voteCount: r.voteCount,
    rank: r.rank ?? null,
    totalVoters: r.totalVoters,
    matchedSyllable: r.matchedSyllable ?? null,
    runnersUp: runnersUpOn ? (r.runnersUp ?? []).map((x) => ({ name: x.name, votes: x.votes })) : null,
  };
  const live = statsPayload(s, runnersUpOn);
  delete live['guesses'];
  return JSON.stringify(stored) !== JSON.stringify(live);
}

export interface RevealDetails {
  finalName: string;
  meaning?: string;
  origin?: string;
  revealMessage?: string;
  babyPhotoUrl?: string;
}

@Injectable({ providedIn: 'root' })
export class RevealService {
  private readonly db = inject(FIRESTORE);
  private readonly auth = inject(AuthService);
  private readonly audit = inject(AuditService);
  private readonly polls = inject(PollsService);

  private ref(pollId: string) {
    return doc(this.db, 'polls', pollId, 'reveal', 'main').withConverter(revealConverter);
  }

  /** Admin: live reveal document. */
  reveal$(pollId: string): Observable<Reveal | null> {
    return docData$(this.ref(pollId));
  }

  /**
   * Public: fetch the reveal from the server. Returns null while the rules still hide it
   * (before revealAt, or when it doesn't exist).
   */
  async fetchReveal(pollId: string): Promise<Reveal | null> {
    try {
      const snap = await getDocFromServer(this.ref(pollId));
      return snap.exists() ? snap.data() : null;
    } catch (err) {
      if (isPermissionDenied(err)) return null;
      throw err;
    }
  }

  /**
   * How a name fared in a poll: used for the "18 votes (#1 on the family poll)" line, plus the
   * "Guess the name" tally when the family runs the game.
   * Always read from the server, so the reveal reflects the latest votes (not the local cache).
   */
  async statsFor(poll: Poll, finalName: string): Promise<RevealStats> {
    const pollId = poll.id;
    const [namesSnap, votesSnap, guessSnap] = await Promise.all([
      getDocsFromServer(collection(this.db, 'polls', pollId, 'names').withConverter(pollNameConverter)),
      getDocsFromServer(collection(this.db, 'polls', pollId, 'votes').withConverter(voteConverter)),
      poll.revealStyle.guessing
        ? getDocsFromServer(collection(this.db, 'polls', pollId, 'guesses').withConverter(guessConverter))
        : Promise.resolve(null),
    ]);
    const names = namesSnap.docs.map((d) => d.data());
    const stats = this.statsFromData(names, votesSnap.docs.map((d) => d.data()), finalName, poll.syllables);
    return {
      ...stats,
      guesses: guessSnap ? guessStats(guessSnap.docs.map((d) => d.data()), names, finalName) : null,
    };
  }

  statsFromData(
    names: readonly PollName[],
    ballots: readonly { nameIds: readonly string[] }[],
    finalName: string,
    syllables: readonly string[],
  ): Omit<RevealInput, keyof RevealDetails> {
    const tally = computeTally(names, ballots, true);
    const row = tally.rows.find((r) => r.name.nameLower === nameKey(finalName));
    const runnersUp = tally.rows
      .filter((r) => r !== row && r.votes > 0)
      .slice(0, 3)
      .map((r) => ({ name: r.name.name, votes: r.votes }));
    return {
      runnersUp,
      onBallot: !!row,
      voteCount: row?.votes ?? 0,
      rank: row && row.votes > 0 ? row.rank : null,
      totalVoters: tally.totalVoters,
      matchedSyllable: matchingSyllable(finalName, syllables),
    };
  }

  /**
   * Saves (or updates) the reveal for one or more polls of the same baby, in one batch:
   * reveal/main, poll revealStatus/revealAt (+ close), and the baby's finalName/status.
   * `revealAt` null = reveal now (server time).
   */
  async saveReveal(opts: {
    polls: readonly Poll[];
    details: RevealDetails;
    statsByPoll: ReadonlyMap<string, Omit<RevealInput, keyof RevealDetails>>;
    revealAt: Date | null;
    closePolls: boolean;
    existingRevealAt?: Date | null;
    /** Saved on every poll; decides whether runners-up are stored with the reveal. */
    style: RevealStyle;
  }): Promise<void> {
    const batch = new ChunkedBatch(this.db);
    const by = this.auth.user()?.email ?? this.auth.user()?.uid ?? 'admin';
    const at = opts.revealAt ? Timestamp.fromDate(opts.revealAt) : serverTimestamp();
    const scheduled = !!opts.revealAt && opts.revealAt.getTime() > Date.now();
    const d = opts.details;
    for (const p of opts.polls) {
      const stats = opts.statsByPoll.get(p.id);
      batch.set(doc(this.db, 'polls', p.id, 'reveal', 'main'), {
        finalName: d.finalName.trim(),
        meaning: d.meaning?.trim() || null,
        origin: d.origin?.trim() || null,
        revealMessage: d.revealMessage?.trim() || null,
        babyPhotoUrl: d.babyPhotoUrl?.trim() || null,
        revealAt: at,
        revealedBy: by,
        onBallot: stats?.onBallot ?? false,
        voteCount: stats?.voteCount ?? 0,
        rank: stats?.rank ?? null,
        totalVoters: stats?.totalVoters ?? 0,
        matchedSyllable: stats?.matchedSyllable ?? null,
        nakshatraLabel: p.nakshatraLabel,
        runnersUp: opts.style.runnersUp ? (stats?.runnersUp ?? []) : null,
        guesses: stats?.guesses ?? null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(this.db, 'polls', p.id), {
        revealStatus: scheduled ? 'scheduled' : 'revealed',
        revealAt: at,
        revealStyle: this.polls.revealStylePayload(opts.style),
        ...(opts.closePolls && p.status === 'open' ? { status: 'closed' } : {}),
        updatedAt: serverTimestamp(),
      });
    }
    const first = opts.polls[0];
    if (first) {
      batch.update(doc(this.db, 'couples', first.coupleId, 'babies', first.babyId), {
        finalName: d.finalName.trim(),
        status: 'named',
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    if (first) {
      void this.audit.record({
        action: scheduled ? 'reveal.scheduled' : 'reveal.revealed',
        summary: scheduled ? `Scheduled the name reveal for ${opts.revealAt?.toLocaleString('en-IN')}` : 'Revealed the name',
        coupleId: first.coupleId,
        babyId: first.babyId,
        pollId: first.id,
      });
    }
  }

  /** Edits the message/photo/meaning and the look of an existing reveal without changing its time. */
  /** Edits the reveal's texts and look, and refreshes its vote numbers from the latest votes. */
  async updateDetails(poll: Poll, finalName: string, details: RevealDetails, style: RevealStyle): Promise<void> {
    const stats = await this.statsFor({ ...poll, revealStyle: style }, finalName);
    const batch = new ChunkedBatch(this.db);
    batch.update(doc(this.db, 'polls', poll.id, 'reveal', 'main'), {
      meaning: details.meaning?.trim() || null,
      origin: details.origin?.trim() || null,
      revealMessage: details.revealMessage?.trim() || null,
      babyPhotoUrl: details.babyPhotoUrl?.trim() || null,
      ...statsPayload(stats, style.runnersUp),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(this.db, 'polls', poll.id), { revealStyle: this.polls.revealStylePayload(style), updatedAt: serverTimestamp() });
    await batch.commit();
  }

  /**
   * Recomputes the reveal's vote numbers (count, rank, voters, runners-up) from the latest
   * votes on the server, and saves them only if they changed. Returns true when it saved.
   * Used after a vote is removed and whenever the Reveal tab notices the numbers are out of date.
   */
  async refreshStats(poll: Poll): Promise<boolean> {
    const snap = await getDocFromServer(this.ref(poll.id));
    if (!snap.exists()) return false;
    const r = snap.data();
    const stats = await this.statsFor(poll, r.finalName);
    const runnersUpOn = poll.revealStyle.runnersUp;
    if (!statsDiffer(r, stats, runnersUpOn) && sameGuesses(r.guesses, stats.guesses)) return false;
    await updateDoc(doc(this.db, 'polls', poll.id, 'reveal', 'main'), { ...statsPayload(stats, runnersUpOn), updatedAt: serverTimestamp() });
    return true;
  }

  /** Reveal look for a poll that hasn't been revealed yet (or the family default). */
  async updateStyle(pollId: string, style: RevealStyle): Promise<void> {
    await updateDoc(doc(this.db, 'polls', pollId), { revealStyle: this.polls.revealStylePayload(style), updatedAt: serverTimestamp() });
  }

  /** Undo: deletes reveal/main, resets the poll's reveal state and the baby's name status. */
  async undo(poll: Poll, resetBaby: boolean): Promise<void> {
    const batch = new ChunkedBatch(this.db);
    batch.delete(doc(this.db, 'polls', poll.id, 'reveal', 'main'));
    batch.update(doc(this.db, 'polls', poll.id), { revealStatus: 'none', revealAt: null, updatedAt: serverTimestamp() });
    if (resetBaby) {
      batch.update(doc(this.db, 'couples', poll.coupleId, 'babies', poll.babyId), {
        finalName: deleteField(),
        status: 'naming',
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    void this.audit.record({ action: 'reveal.undone', summary: 'Undid the name reveal', coupleId: poll.coupleId, pollId: poll.id });
  }
}
