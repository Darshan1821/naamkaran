import { computed, DestroyRef, effect, inject, Injectable, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, distinctUntilChanged, Observable, of, switchMap } from 'rxjs';
import { Ballot, inFinalRound, isPollAcceptingVotes, isRevealLive, ListedVoter, NameOrder, Poll, PollName, Suggestion, Vote } from '../../core/models/poll.model';
import { I18n } from '../../core/i18n/i18n.service';
import { AuthService } from '../../core/services/auth.service';
import { NetworkService } from '../../core/services/network.service';
import { GuestsService } from '../../core/services/guests.service';
import { Guest } from '../../core/models/guest.model';
import { PollsService } from '../../core/services/polls.service';
import { SuggestionsService } from '../../core/services/suggestions.service';
import { VotesService } from '../../core/services/votes.service';
import { nameKey } from '../../core/utils/name-utils';
import { rememberPoll } from '../../core/utils/recent-polls';

/** Signed-out viewers get one shuffle per browser tab. */
const SESSION_SEED = Math.random().toString(36).slice(2);

/** Small, fast string hash (FNV-1a): a stable sort key per name for the shuffle. */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Ballot order. A shuffle keyed by voter + poll stays the same across reloads, and new names don't move the others. */
export function orderNames(names: readonly PollName[], order: NameOrder, seed: string): PollName[] {
  if (order === 'az') return [...names].sort((a, b) => a.name.localeCompare(b.name));
  if (order === 'shuffle') {
    const keyed = names.map((n) => ({ n, k: hash(`${seed}|${n.id}`) }));
    return keyed.sort((a, b) => a.k - b.k).map((x) => x.n);
  }
  return [...names];
}

/** undefined = loading, null = missing/not allowed. */
type Loadable<T> = T | null | undefined;

function safe<T>(obs: Observable<T>, fallback: T): Observable<T> {
  return obs.pipe(
    catchError((err: unknown) => {
      console.warn(err);
      return of(fallback);
    }),
  );
}

/**
 * Shared state for the poller pages of one poll (provided on the /p/:pollId route).
 * Pages call `use(pollId)`; everything else is derived from live Firestore listeners.
 */
@Injectable()
export class PollerContext {
  private readonly polls = inject(PollsService);
  private readonly votesSvc = inject(VotesService);
  private readonly suggestionsSvc = inject(SuggestionsService);
  readonly auth = inject(AuthService);
  readonly network = inject(NetworkService);
  private readonly i18n = inject(I18n);

  readonly pollId = signal<string | null>(null);
  /** Ticks every 15s so time-based states (opens/closes/reveal) update on their own. */
  readonly now = signal(Date.now());

  readonly poll = toSignal<Loadable<Poll>>(
    toObservable(this.pollId).pipe(
      switchMap((id) => (id ? safe<Poll | null>(this.polls.poll$(id), null) : of(undefined))),
    ),
    { initialValue: undefined },
  );

  /** Only readable when the poll is open/closed. Inactive names are hidden from pollers. */
  readonly allNames = toSignal<Loadable<PollName[]>>(
    toObservable(computed(() => {
      const p = this.poll();
      return p && p.status !== 'draft' ? p.id : null;
    })).pipe(
      distinctUntilChanged(),
      switchMap((id) => (id ? safe<PollName[] | null>(this.polls.names$(id), null) : of(undefined))),
    ),
    { initialValue: undefined },
  );
  /** Active names in the family's chosen order (A–Z, theirs, or a per-voter shuffle); the shortlist in a final round. */
  readonly names = computed(() => {
    const p = this.poll();
    // B2: the final round's ballot is the family's shortlist.
    const short = p && inFinalRound(p) ? new Set(p.finalRound?.shortlist) : null;
    const active = this.allNames()?.filter((n) => n.isActive && (!short || short.has(n.id))) ?? [];
    return p ? orderNames(active, p.display.nameOrder, `${p.id}|${this.voter()?.uid ?? SESSION_SEED}`) : active;
  });

  readonly user = this.auth.user;
  readonly voter = computed(() => {
    const u = this.user();
    return u && this.auth.isGoogleUser() ? u : null;
  });

  /** Couple managed by the signed-in voter, if any (for the "You're a host" chip). */
  private readonly ownedCoupleId = toSignal(
    toObservable(computed(() => this.voter()?.uid ?? null)).pipe(
      distinctUntilChanged(),
      switchMap((uid) => (uid ? this.auth.ownedCoupleId(uid) : of(null))),
    ),
    { initialValue: null },
  );
  /** The voter manages this poll's family: they can still vote, and get a link to manage it. */
  readonly isHost = computed(() => {
    const p = this.poll();
    return !!p && !!this.ownedCoupleId() && p.coupleId === this.ownedCoupleId();
  });

  private readonly voterKey = computed(() => {
    const id = this.pollId();
    const u = this.voter();
    return id && u ? `${id}|${u.uid}` : null;
  });

  readonly myVote = toSignal<Loadable<Vote>>(
    toObservable(this.voterKey).pipe(
      distinctUntilChanged(),
      switchMap((key) => {
        if (!key) return of(null);
        const [pollId, uid] = key.split('|');
        return safe<Vote | null>(this.votesSvc.myVote$(pollId, uid), null);
      }),
    ),
    { initialValue: undefined },
  );

  readonly hasVoted = computed(() => !!this.myVote());
  /**
   * The vote is on the server, not just a pending local write. Listeners that the rules allow only
   * after voting (live results, reactions, comments) wait for this: started on the local copy, the
   * server would refuse them while the vote is still in flight (slow phones saw "Results aren't
   * available" right after voting).
   */
  readonly voteOnServer = toSignal(
    toObservable(this.voterKey).pipe(
      distinctUntilChanged(),
      switchMap((key) => {
        if (!key) return of(false);
        const [pollId, uid] = key.split('|');
        return safe(this.votesSvc.voteOnServer$(pollId, uid), false);
      }),
      distinctUntilChanged(),
    ),
    { initialValue: false },
  );

  private readonly guests = inject(GuestsService);
  /** Invite-only poll: voting, suggesting and guessing need the family's OK. */
  readonly guestOnly = computed(() => this.poll()?.access === 'guests');
  private readonly guestKey = computed(() => {
    const p = this.poll();
    const email = this.voter()?.email;
    return p && p.access === 'guests' && email ? `${p.coupleId}|${email}` : null;
  });
  /** The voter's own guest-list entry on an invite-only poll (undefined while loading, null if none). */
  readonly guestEntry = toSignal<Loadable<Guest>>(
    toObservable(this.guestKey).pipe(
      distinctUntilChanged(),
      switchMap((key) => {
        if (!key) return of(null);
        const [coupleId, email] = key.split('|');
        return safe<Guest | null>(this.guests.mine$(coupleId, email), null);
      }),
    ),
    { initialValue: undefined },
  );
  /** May vote, suggest and guess: open poll, or approved on the guest list. */
  readonly onGuestList = computed(() => !this.guestOnly() || this.guestEntry()?.status === 'approved');

  /** When the voter last saved their picks. */
  readonly votedAt = computed(() => {
    const v = this.myVote();
    return v ? (v.updatedAt ?? v.createdAt) : null;
  });

  /** Ids of ballot names added after the voter last saved (e.g. approved suggestions). */
  readonly newNameIds = computed(() => {
    const at = this.votedAt();
    if (!at) return new Set<string>();
    return new Set(this.names().filter((n) => n.createdAt && n.createdAt > at).map((n) => n.id));
  });

  /** Voters can change their picks for as long as the poll accepts votes. */
  readonly canChangeVote = computed(() => this.hasVoted() && this.acceptingVotes() && !!this.poll()?.allowVoteChange && this.onGuestList());

  readonly mySuggestions = toSignal(
    toObservable(this.voterKey).pipe(
      distinctUntilChanged(),
      switchMap((key) => {
        if (!key) return of([]);
        const [pollId, uid] = key.split('|');
        return safe<Suggestion[]>(this.suggestionsSvc.mine$(pollId, uid), []);
      }),
    ),
    { initialValue: [] as Suggestion[] },
  );

  readonly acceptingVotes = computed(() => {
    const p = this.poll();
    return !!p && isPollAcceptingVotes(p, this.now());
  });

  readonly notYetOpen = computed(() => {
    const p = this.poll();
    return !!p && p.status === 'open' && !!p.opensAt && p.opensAt.getTime() > this.now();
  });

  /** Closed for display purposes (status closed, or past closesAt). */
  readonly isClosed = computed(() => {
    const p = this.poll();
    return !!p && (p.status === 'closed' || (p.status === 'open' && !!p.closesAt && p.closesAt.getTime() <= this.now()));
  });

  readonly revealLive = computed(() => {
    const p = this.poll();
    return !!p && isRevealLive(p, this.now());
  });

  readonly revealScheduled = computed(() => {
    const p = this.poll();
    return !!p && p.revealStatus === 'scheduled' && !!p.revealAt && p.revealAt.getTime() > this.now();
  });

  /** Mirrors the Firestore rule `resultsVisible()`. */
  readonly resultsVisible = computed(() => {
    const p = this.poll();
    if (!p) return false;
    if (p.resultsVisibility === 'admin-only') return false;
    if (p.status === 'closed') return true;
    return p.resultsVisibility === 'after-vote' && this.hasVoted();
  });

  readonly canSuggest = computed(() => {
    const p = this.poll();
    return !!p && p.allowSuggestions && !p.finalRound && this.acceptingVotes() && (!this.voter() || this.onGuestList());
  });

  readonly ballots = toSignal<Loadable<Ballot[]>>(
    toObservable(
      computed(() => {
        const id = this.pollId();
        // Re-subscribe when visibility or identity changes (rules are evaluated per listener).
        // Before close, "after vote" results wait until the vote is on the server (see voteOnServer).
        const p = this.poll();
        const readable = this.resultsVisible() && (p?.status === 'closed' || this.voteOnServer());
        return id && readable ? `${id}|${this.user()?.uid ?? ''}` : null;
      }),
    ).pipe(
      distinctUntilChanged(),
      switchMap((key) => (key ? safe<Ballot[] | null>(this.votesSvc.ballots$(key.split('|')[0]), null) : of(undefined))),
    ),
    { initialValue: undefined },
  );

  /** Cover photo (data: URL), loaded only when the poll has one. */
  readonly cover = toSignal<string | null>(
    toObservable(computed(() => {
      const p = this.poll();
      return p?.appearance.hasCover ? p.id : null;
    })).pipe(
      distinctUntilChanged(),
      switchMap((id) => (id ? safe<string | null>(this.polls.cover$(id), null) : of(null))),
    ),
    { initialValue: null },
  );

  /** Public "who voted" list, when the family turned it on. */
  readonly listedVoters = toSignal(
    toObservable(computed(() => {
      const p = this.poll();
      return p?.display.showWhoVoted && p.status !== 'draft' ? p.id : null;
    })).pipe(
      distinctUntilChanged(),
      switchMap((id) => (id ? safe<ListedVoter[]>(this.votesSvc.listedVoters$(id), []) : of([] as ListedVoter[]))),
    ),
    { initialValue: [] as ListedVoter[] },
  );

  readonly myPicks = computed(() => this.myVote()?.nameIds ?? []);
  readonly myPickNames = computed(() => {
    const byId = new Map((this.allNames() ?? []).map((n) => [n.id, n.name]));
    return this.myPicks()
      .map((id) => byId.get(id))
      .filter((n): n is string => !!n);
  });

  readonly pollUrl = computed(() => `${location.origin}/p/${this.pollId() ?? ''}`);
  readonly revealUrl = computed(() => `${this.pollUrl()}/reveal`);

  constructor() {
    const t = setInterval(() => this.now.set(Date.now()), 15_000);
    inject(DestroyRef).onDestroy(() => clearInterval(t));

    // "Recently viewed" in My votes and on the landing page (this device only).
    let remembered = '';
    effect(() => {
      const p = this.poll();
      if (!p || remembered === p.id) return;
      remembered = p.id;
      rememberPoll({ pollId: p.id, title: p.title, couple: p.coupleDisplayName, baby: p.babyNickname ?? '' });
    });
  }

  use(pollId: string): void {
    if (this.pollId() !== pollId) this.pollId.set(pollId);
  }

  /** "Ananya & Rohan" possessive-friendly display name. */
  readonly coupleName = computed(() => this.poll()?.coupleDisplayName ?? '');

  /** The baby's sex as a name gender, for spelling the revealed name in Devanagari / Gujarati. */
  readonly babyNameGender = computed<'boy' | 'girl' | 'unisex'>(() => {
    const s = this.poll()?.babySex;
    return s === 'male' ? 'boy' : s === 'female' ? 'girl' : 'unisex';
  });

  /** The ballot entry spelled like `name`, which may carry the parents' own native-script spelling. */
  spellingOf(name: string | null | undefined): PollName | null {
    const key = name ? nameKey(name) : '';
    return key ? ((this.allNames() ?? []).find((n) => n.nameLower === key) ?? null) : null;
  }

  readonly shareMessage = computed(() => {
    const p = this.poll();
    return p
      ? this.i18n.t('🍼 {family} need your help choosing a name for their little one! Vote for your favourites here:', { family: p.coupleDisplayName })
      : this.i18n.t('Help choose a baby name:');
  });
}
