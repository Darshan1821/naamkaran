import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { Router, RouterLink } from '@angular/router';
import { catchError, of, switchMap } from 'rxjs';
import { Blessing } from '../../../core/models/keepsake.model';
import { effectiveStatus, Poll, PollName, Suggestion, Vote } from '../../../core/models/poll.model';
import { KeepsakeService } from '../../../core/services/keepsake.service';
import { BreadcrumbService } from '../../../core/services/breadcrumb.service';
import { PollsService } from '../../../core/services/polls.service';
import { SuggestionsService } from '../../../core/services/suggestions.service';
import { VotesService } from '../../../core/services/votes.service';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { QrShare } from '../../../shared/components/qr-share/qr-share';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';
import { RevealAdmin } from '../reveal/reveal-admin';
import { Workspace } from '../workspace';
import { SuggestionsTable } from '../suggestions/suggestions-table';
import { PollBlessingsTab } from './poll-blessings-tab';
import { PollInsights } from './poll-insights';
import { PollTalk } from './poll-talk';
import { PollNamesTab } from './poll-names-tab';
import { PollSettingsTab } from './poll-settings-tab';
import { PollStats } from './poll-stats';
import { PollVotersTab } from './poll-voters-tab';

const TABS = ['results', 'names', 'voters', 'suggestions', 'share', 'reveal', 'blessings', 'settings'] as const;
type Tab = (typeof TABS)[number];

@Component({
  selector: 'app-poll-detail',
  imports: [
    RouterLink,
    MatTabsModule,
    MatButtonModule,
    MatIconModule,
    Skeleton,
    EmptyState,
    QrShare,
    PollStats,
    PollNamesTab,
    PollVotersTab,
    PollSettingsTab,
    SuggestionsTable,
    RevealAdmin,
    PollBlessingsTab,
    PollInsights,
    PollTalk,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './poll-detail.html',
  styleUrl: './poll-detail.scss',
})
export class PollDetail {
  readonly pollId = input.required<string>();
  readonly tab = input<string>();

  private readonly pollsSvc = inject(PollsService);
  private readonly votesSvc = inject(VotesService);
  private readonly suggestionsSvc = inject(SuggestionsService);
  private readonly keepsake = inject(KeepsakeService);
  private readonly router = inject(Router);
  private readonly crumbs = inject(BreadcrumbService);
  protected readonly ws = inject(Workspace);

  protected readonly status = effectiveStatus;

  protected readonly poll = toSignal<Poll | null | undefined>(
    toObservable(this.pollId).pipe(switchMap((id) => this.pollsSvc.poll$(id).pipe(catchError(() => of(null))))),
    { initialValue: undefined },
  );
  protected readonly names = toSignal<PollName[] | null | undefined>(
    toObservable(this.pollId).pipe(switchMap((id) => this.pollsSvc.names$(id).pipe(catchError(() => of(null))))),
    { initialValue: undefined },
  );
  protected readonly votes = toSignal<Vote[] | null | undefined>(
    toObservable(this.pollId).pipe(switchMap((id) => this.votesSvc.votes$(id).pipe(catchError(() => of(null))))),
    { initialValue: undefined },
  );
  protected readonly suggestions = toSignal<Suggestion[] | null | undefined>(
    toObservable(this.pollId).pipe(switchMap((id) => this.suggestionsSvc.forPoll$(id).pipe(catchError(() => of(null))))),
    { initialValue: undefined },
  );

  protected readonly blessings = toSignal<Blessing[] | null | undefined>(
    toObservable(this.pollId).pipe(switchMap((id) => this.keepsake.allBlessings$(id).pipe(catchError(() => of(null))))),
    { initialValue: undefined },
  );
  protected readonly pendingBlessings = computed(() => (this.blessings() ?? []).filter((b) => b.status === 'pending').length);

  protected readonly selectedIndex = linkedSignal(() => Math.max(0, TABS.indexOf((this.tab() ?? 'results') as Tab)));
  protected readonly pendingCount = computed(() => (this.suggestions() ?? []).filter((s) => s.status === 'pending').length);
  protected readonly pollUrl = computed(() => `${location.origin}/p/${this.pollId()}`);
  protected readonly shareMessage = computed(() => {
    const p = this.poll();
    return p
      ? `🍼 ${p.coupleDisplayName} need your help choosing a name for their little one! Vote for your favourites here:`
      : '';
  });

  constructor() {
    effect(() => {
      const p = this.poll();
      this.crumbs.set([
        { label: 'Polls', link: this.ws.pollsLink() },
        ...(p && this.ws.isAdmin ? [{ label: p.coupleDisplayName, link: `/admin/couples/${p.coupleId}` }] : []),
        { label: p?.title ?? 'Poll' },
      ]);
    });
  }

  protected onTab(index: number): void {
    this.selectedIndex.set(index);
    void this.router.navigate([], { queryParams: { tab: TABS[index] }, replaceUrl: true, queryParamsHandling: 'merge' });
  }
}
