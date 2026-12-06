import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { I18n } from '../../../core/i18n/i18n.service';
import { TPipe } from '../../../core/i18n/t.pipe';
import { AnalyticsService } from '../../../core/services/analytics.service';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { matchingSyllable } from '../../../core/data/jyotish.data';
import { isPollAcceptingVotes, NameGender, PollName } from '../../../core/models/poll.model';
import { MetaService } from '../../../core/services/meta.service';
import { PrefsSync, VoterIdentity } from '../../../core/services/prefs-sync.service';
import { PrefsService } from '../../../core/services/prefs.service';
import { PollsService } from '../../../core/services/polls.service';
import { ToastService } from '../../../core/services/toast.service';
import { VotesService } from '../../../core/services/votes.service';
import { isPermissionDenied } from '../../../core/utils/error-messages';
import { celebrate } from '../../../core/utils/motion';
import { NameCard } from '../../../shared/components/name-card/name-card';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';
import { NotFound } from '../../not-found/not-found';
import { PollHero } from '../components/poll-hero';
import { ResultsSection } from '../components/results-section';
import { RevealCountdownCard } from '../components/reveal-countdown-card';
import { SignInCard } from '../components/sign-in-card';
import { FinalRoundNote } from '../components/final-round-note';
import { JoinCard } from '../components/join-card';
import { SuggestionsPanel } from '../components/suggestions-panel';
import { WhoVoted } from '../components/who-voted';
import { NameTalk } from '../components/name-talk';
import { ConfirmVoteData, ConfirmVoteDialog, ConfirmVoteResult } from '../confirm-vote-dialog/confirm-vote-dialog';
import { PollerContext } from '../poller-context';

type PageState = 'loading' | 'missing' | 'draft' | 'not-open-yet' | 'closed' | 'signin' | 'checking' | 'voted' | 'ballot' | 'join';

@Component({
  selector: 'app-poll-page',
  imports: [TPipe, JoinCard, FinalRoundNote, 
    PollHero,
    SignInCard,
    NameCard,
    Skeleton,
    ResultsSection,
    RevealCountdownCard,
    SuggestionsPanel,
    WhoVoted,
    NameTalk,
    NotFound,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './poll-page.html',
})
export class PollPage {
  protected readonly i18n = inject(I18n);
  readonly pollId = input.required<string>();
  /** `?change=1`: a voter who already voted is changing their picks. */
  readonly change = input<string>();

  protected readonly ctx = inject(PollerContext);
  private readonly votes = inject(VotesService);
  private readonly polls = inject(PollsService);
  private readonly dialog = inject(MatDialog);
  private readonly toast = inject(ToastService);
  private readonly analytics = inject(AnalyticsService);
  private readonly router = inject(Router);
  private readonly meta = inject(MetaService);
  private readonly prefs = inject(PrefsService);
  private readonly prefsSync = inject(PrefsSync);

  // Ballot state
  protected readonly selected = signal<string[]>([]);
  protected readonly search = signal('');
  protected readonly syllableFilter = signal<string | null>(null);
  protected readonly genderFilter = signal<NameGender | null>(null);
  /** Phones: syllable/gender chips are folded behind a "Filters" button. */
  protected readonly filtersOpen = signal(false);
  protected readonly activeFilterCount = computed(() => (this.syllableFilter() ? 1 : 0) + (this.genderFilter() ? 1 : 0));
  protected readonly shaking = signal(false);
  protected readonly submitting = signal(false);
  protected readonly genders: { key: NameGender; label: string }[] = [
    { key: 'boy', label: 'Boy' },
    { key: 'girl', label: 'Girl' },
    { key: 'unisex', label: 'Unisex' },
  ];

  protected readonly state = computed<PageState>(() => {
    const p = this.ctx.poll();
    if (p === undefined) return 'loading';
    if (p === null) return 'missing';
    if (p.status === 'draft') return 'draft';
    if (this.ctx.notYetOpen()) return 'not-open-yet';
    if (this.ctx.isClosed()) return 'closed';
    const user = this.ctx.user();
    if (user === undefined) return 'loading';
    if (!this.ctx.voter()) return 'signin';
    const vote = this.ctx.myVote();
    if (vote === undefined) return 'checking';
    if (vote) return this.changing() ? 'ballot' : 'voted';
    // Invite-only: people not (yet) on the family's guest list ask to join instead.
    if (p.access === 'guests') {
      const g = this.ctx.guestEntry();
      if (g === undefined) return 'checking';
      if (g?.status !== 'approved') return 'join';
    }
    return 'ballot';
  });

  /** Changing an existing vote (only while the poll accepts votes). */
  protected readonly changing = computed(() => !!this.change() && this.ctx.canChangeVote());
  private prefilledFor: string | null = null;

  /** Picks identical to the saved vote: nothing to update. */
  protected readonly unchanged = computed(() => {
    const saved = this.ctx.myVote()?.nameIds ?? [];
    const now = this.validSelected();
    return this.changing() && now.length === saved.length && now.every((id) => saved.includes(id));
  });

  /** Selected ids that still exist on the (active) ballot. */
  protected readonly validSelected = computed(() => {
    const ids = new Set(this.ctx.names().map((n) => n.id));
    return this.selected().filter((id) => ids.has(id));
  });
  protected readonly selectedNames = computed(() => {
    const byId = new Map(this.ctx.names().map((n) => [n.id, n]));
    return this.validSelected()
      .map((id) => byId.get(id))
      .filter((n): n is PollName => !!n);
  });

  protected readonly min = computed(() => this.ctx.poll()?.minSelections ?? 1);
  protected readonly max = computed(() => this.ctx.poll()?.maxSelections ?? 5);
  protected readonly canSubmit = computed(
    () =>
      this.validSelected().length >= this.min() && !this.submitting() && this.ctx.network.online() && !this.unchanged(),
  );

  protected readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    const syl = this.syllableFilter();
    const g = this.genderFilter();
    const syllables = this.ctx.poll()?.syllables ?? [];
    return this.ctx.names().filter((n) => {
      if (q && !n.nameLower.includes(q) && !(n.meaning ?? '').toLowerCase().includes(q)) return false;
      if (g && n.gender !== g) return false;
      if (syl && matchingSyllable(n.name, syllables)?.toLowerCase() !== syl.toLowerCase()) return false;
      return true;
    });
  });

  protected readonly selectionText = computed(() => {
    const n = this.validSelected().length;
    const min = this.min();
    if (n < min) return this.i18n.t('{n} selected · pick at least {min}', { n, min });
    return this.i18n.t('{n} of max {max} selected', { n, max: this.max() });
  });

  constructor() {
    effect(() => this.ctx.use(this.pollId()));

    effect(() => {
      const p = this.ctx.poll();
      if (p) {
        this.meta.set({
          title: `${p.title} · ${p.coupleDisplayName}`,
          description: `${p.coupleDisplayName} need your help choosing a name${p.babyNickname ? ` for ${p.babyNickname}` : ''}. Pick your favourites!`,
        });
      }
    });

    // Changing a vote: start from the saved picks (once per vote).
    effect(() => {
      const vote = this.ctx.myVote();
      if (this.changing() && vote && this.prefilledFor !== vote.id) {
        this.prefilledFor = vote.id;
        this.selected.set([...vote.nameIds]);
      }
    });

    // Already voted → thank-you page. Reveal is live → reveal page.
    effect(() => {
      if (this.ctx.revealLive()) {
        void this.router.navigate(['/p', this.pollId(), 'reveal'], { replaceUrl: true });
      } else if (this.state() === 'voted' && !this.submitting()) {
        void this.router.navigate(['/p', this.pollId(), 'thank-you'], { replaceUrl: true });
      }
    });
  }

  protected isSelected(id: string): boolean {
    return this.validSelected().includes(id);
  }

  protected toggle(id: string): void {
    const current = this.validSelected();
    if (current.includes(id)) {
      this.selected.set(current.filter((x) => x !== id));
      return;
    }
    if (current.length >= this.max()) {
      this.shaking.set(true);
      setTimeout(() => this.shaking.set(false), 500);
      this.toast.info(this.i18n.t('You can choose up to {max} names. Remove one to pick another.', { max: this.max() }));
      return;
    }
    this.selected.set([...current, id]);
  }

  protected clearFilters(): void {
    this.search.set('');
    this.syllableFilter.set(null);
    this.genderFilter.set(null);
  }

  protected async submit(): Promise<void> {
    const poll = this.ctx.poll();
    const user = this.ctx.voter();
    if (!poll || !user || !this.canSubmit()) return;
    if (!this.ctx.network.online()) {
      this.toast.error('You’re offline. Please reconnect to submit your vote.');
      return;
    }
    const updating = this.changing();
    const data: ConfirmVoteData = {
      names: this.selectedNames().map((n) => n.name),
      updating,
      googleName: user.displayName ?? '',
      identity: this.prefsSync.identity(),
      canChangeLater: poll.allowVoteChange,
      askListed: poll.display.showWhoVoted,
    };
    const result = await firstValueFrom(
      this.dialog
        .open<ConfirmVoteDialog, ConfirmVoteData, ConfirmVoteResult>(ConfirmVoteDialog, { data, width: '440px', maxWidth: '94vw' })
        .afterClosed(),
    );
    if (!result) return;
    const identity = result.identity;
    // Remember it for next time (best effort; the vote itself carries it either way).
    if (JSON.stringify(identity) !== JSON.stringify(cleanIdentity(this.prefsSync.identity()))) {
      void this.prefsSync.saveIdentity(identity).catch((err: unknown) => console.warn(err));
    }

    this.submitting.set(true);
    try {
      if (updating) {
        await this.votes.updateVote(poll.id, user, this.validSelected(), identity, result.listed);
        this.prefs.vibrate();
        this.toast.success('Your vote has been updated');
      } else {
        await this.votes.submitVote(poll.id, user, this.validSelected(), identity, !!result.listed);
        this.prefs.vibrate(); // short haptic confirmation (unless turned off in settings)
        void celebrate('vote');
        this.analytics.event('vote_cast');
      }
      await this.router.navigate(['/p', poll.id, 'thank-you'], { replaceUrl: true });
    } catch (err) {
      if (updating) await this.handleUpdateError(err, poll.id);
      else await this.handleSubmitError(err, poll.id, user.uid);
    } finally {
      this.submitting.set(false);
    }
  }

  private async handleUpdateError(err: unknown, pollId: string): Promise<void> {
    if (isPermissionDenied(err)) {
      const fresh = await this.polls.getPoll(pollId).catch(() => null);
      if (!fresh || !isPollAcceptingVotes(fresh)) {
        this.toast.error('Sorry, this poll just closed. Your earlier vote still counts.');
        return;
      }
    }
    this.toast.error(err, 'We couldn’t update your vote. Your earlier vote still counts — please try again.');
  }

  private async handleSubmitError(err: unknown, pollId: string, uid: string): Promise<void> {
    if (!isPermissionDenied(err)) {
      this.toast.error(err, 'We couldn’t save your vote. Please try again.');
      return;
    }
    try {
      if (await this.votes.hasVotedOnServer(pollId, uid)) {
        this.toast.info('You’ve already voted in this poll — thank you!');
        await this.router.navigate(['/p', pollId, 'thank-you'], { replaceUrl: true });
        return;
      }
      const fresh = await this.polls.getPoll(pollId);
      if (!fresh || !isPollAcceptingVotes(fresh)) {
        this.toast.error('Sorry, this poll just closed.');
        return;
      }
    } catch {
      /* fall through */
    }
    this.toast.error('Your vote couldn’t be saved. Please refresh and try again.');
  }
}

function cleanIdentity(i: VoterIdentity | undefined): VoterIdentity {
  return {
    ...(i?.displayName ? { displayName: i.displayName } : {}),
    ...(i?.relation ? { relation: i.relation } : {}),
    ...(i?.listed ? { listed: true } : {}),
  };
}
