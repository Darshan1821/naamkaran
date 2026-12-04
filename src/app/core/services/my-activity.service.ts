import { computed, inject, Injectable } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { collectionGroup, query, where } from 'firebase/firestore';
import {
  catchError,
  combineLatest,
  distinctUntilChanged,
  from,
  map,
  Observable,
  of,
  shareReplay,
  switchMap,
} from 'rxjs';
import { FIRESTORE } from '../firebase/firebase';
import { Ballot, isRevealLive, Poll, PollName, Reveal, Suggestion, Vote } from '../models/poll.model';
import { suggestionConverter, voteConverter } from '../utils/firestore-converters';
import { collectionData$ } from '../utils/firestore-rx';
import { AuthService } from './auth.service';
import { PollsService } from './polls.service';
import { RevealService } from './reveal.service';
import { VotesService } from './votes.service';

/** One of the signed-in person's votes, with what's needed to show it in "My votes". */
export interface VoteCardData {
  vote: Vote;
  /** null: the poll is gone or can't be read. */
  poll: Poll | null;
  /** null: names not readable (poll paused as a draft). */
  names: PollName[] | null;
  /** null: results aren't visible to voters (yet). */
  ballots: Ballot[] | null;
  /** null: not revealed yet. */
  reveal: Reveal | null;
}

/** undefined = loading, null = couldn't load (e.g. rules not deployed yet). */
type Loadable<T> = T | null | undefined;

function soft<T>(obs: Observable<T>, fallback: T): Observable<T> {
  return obs.pipe(
    catchError((err: unknown) => {
      console.warn(err);
      return of(fallback);
    }),
  );
}

/**
 * The signed-in poller's activity across every poll: votes and suggestions (own-only
 * collection-group queries; the rules reject any query that isn't filtered on the caller's uid).
 */
@Injectable({ providedIn: 'root' })
export class MyActivityService {
  private readonly db = inject(FIRESTORE);
  private readonly auth = inject(AuthService);
  private readonly polls = inject(PollsService);
  private readonly votesSvc = inject(VotesService);
  private readonly reveals = inject(RevealService);

  /** Uid of a Google account (admin password sessions don't vote). */
  readonly uid = computed(() => {
    const u = this.auth.user();
    if (u === undefined) return undefined;
    return u && this.auth.isGoogleUser() ? u.uid : null;
  });
  private readonly uid$ = toObservable(this.uid).pipe(distinctUntilChanged());

  readonly votes = toSignal<Loadable<Vote[]>>(
    this.uid$.pipe(
      switchMap((uid) => {
        if (uid === undefined) return of(undefined);
        if (uid === null) return of([]);
        const q = query(collectionGroup(this.db, 'votes').withConverter(voteConverter), where('uid', '==', uid));
        return soft<Vote[] | null>(collectionData$(q), null);
      }),
    ),
    { initialValue: undefined },
  );

  readonly suggestions = toSignal<Loadable<Suggestion[]>>(
    this.uid$.pipe(
      switchMap((uid) => {
        if (uid === undefined) return of(undefined);
        if (uid === null) return of([]);
        const q = query(
          collectionGroup(this.db, 'suggestions').withConverter(suggestionConverter),
          where('suggestedByUid', '==', uid),
        );
        return soft<Suggestion[] | null>(
          collectionData$(q).pipe(
            map((list) => [...list].sort((a, b) => (b.createdAt?.getTime() ?? Date.now()) - (a.createdAt?.getTime() ?? Date.now()))),
          ),
          null,
        );
      }),
    ),
    { initialValue: undefined },
  );

  /** The couple this account manages (shows "Family portal" in the account menu). */
  readonly ownedCoupleId = toSignal(
    this.uid$.pipe(switchMap((uid) => (uid ? from(this.auth.ownedCoupleId(uid)) : of(null)))),
    { initialValue: null },
  );

  /** Every vote joined with its poll, names, results (when visible) and reveal (when live). */
  readonly voteCards$: Observable<Loadable<VoteCardData[]>> = toObservable(this.votes).pipe(
    // Re-join only when the set of polls or a vote's picks change.
    distinctUntilChanged((a, b) => voteKey(a) === voteKey(b)),
    switchMap((votes) => {
      if (!votes) return of(votes);
      if (!votes.length) return of([]);
      return combineLatest(votes.map((v) => this.card$(v)));
    }),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  /** Live poll docs by id (null when gone), for labelling suggestions. */
  pollsById$(ids: readonly string[]): Observable<Map<string, Poll | null>> {
    const unique = [...new Set(ids)];
    if (!unique.length) return of(new Map());
    return combineLatest(unique.map((id) => soft<Poll | null>(this.polls.poll$(id), null))).pipe(
      map((polls) => new Map(unique.map((id, i) => [id, polls[i]]))),
    );
  }

  private card$(vote: Vote): Observable<VoteCardData> {
    const poll$ = soft<Poll | null>(this.polls.poll$(vote.pollId), null).pipe(shareReplay({ bufferSize: 1, refCount: true }));
    const extras$ = poll$.pipe(
      map((p) => (p ? `${p.id}|${p.status}|${p.resultsVisibility}|${isRevealLive(p)}` : '')),
      distinctUntilChanged(),
      switchMap((key) => {
        if (!key) return of({ names: null, ballots: null, reveal: null });
        const [id, status, visibility, live] = key.split('|');
        const names$ = status === 'draft' ? of(null) : soft<PollName[] | null>(this.polls.names$(id), null);
        // Mirrors the rule resultsVisible() for someone who has voted.
        const visible = visibility === 'after-vote' || (visibility === 'after-close' && status === 'closed');
        const ballots$ = visible ? soft<Ballot[] | null>(this.votesSvc.ballots$(id), null) : of(null);
        const reveal$ = live === 'true' ? soft<Reveal | null>(from(this.reveals.fetchReveal(id)), null) : of(null);
        return combineLatest([names$, ballots$, reveal$]).pipe(map(([names, ballots, reveal]) => ({ names, ballots, reveal })));
      }),
    );
    return combineLatest([poll$, extras$]).pipe(map(([poll, extras]) => ({ vote, poll, ...extras })));
  }
}

function voteKey(votes: Loadable<Vote[]>): string {
  if (votes === undefined) return 'u';
  if (votes === null) return 'n';
  return votes
    .map((v) => `${v.pollId}:${v.nameIds.join(',')}:${v.updatedAt?.getTime() ?? ''}`)
    .sort()
    .join('|');
}
