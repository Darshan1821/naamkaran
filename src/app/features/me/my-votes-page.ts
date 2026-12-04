import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { MyActivityService } from '../../core/services/my-activity.service';
import { forgetPoll, readRecentPolls, RecentPoll } from '../../core/utils/recent-polls';
import { EmptyState } from '../../shared/components/empty-state/empty-state';
import { STATUS_ORDER, toVoteView, VoteView } from './vote-view';
import { VoteCard } from './vote-card';

type Filter = 'all' | 'open' | 'closed' | 'revealed';

interface Group {
  key: string;
  couple: string;
  cards: VoteView[];
}

/** Every vote of the signed-in account, grouped by couple, plus polls opened here but not voted in. */
@Component({
  selector: 'app-my-votes-page',
  imports: [RouterLink, MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule, EmptyState, VoteCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="me-head">
      <h1>My votes</h1>
      <p class="muted">Every family poll you've voted in, and how it's going.</p>
    </header>

    @let list = views();
    @if (list === undefined) {
      <div class="vote-list" aria-busy="true" aria-label="Loading your votes">
        @for (i of [1, 2, 3]; track i) {
          <div class="vote-card nk-card sk-card">
            <span class="skeleton" style="width: 45%; height: 14px"></span>
            <span class="skeleton" style="width: 75%; height: 22px"></span>
            <span class="skeleton" style="width: 60%; height: 28px"></span>
            <span class="skeleton" style="width: 100%; height: 40px"></span>
          </div>
        }
      </div>
    } @else if (list === null) {
      <div class="banner banner-warn" role="alert">
        <mat-icon>cloud_off</mat-icon>
        <span>We couldn't load your votes right now. Please check your connection and try again in a moment.</span>
      </div>
    } @else if (!list.length && !recent().length) {
      <app-empty-state icon="how_to_vote" title="You haven't voted yet" message="Open a poll link the family shared with you. Your votes will show up here.">
        <a mat-flat-button routerLink="/">Open a poll link</a>
      </app-empty-state>
    } @else {
      @if (list.length) {
        <div class="me-tools">
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="me-search">
            <mat-label>Search couple, baby or name</mat-label>
            <mat-icon matPrefix>search</mat-icon>
            <input matInput type="search" [value]="search()" (input)="search.set($any($event.target).value)" />
          </mat-form-field>
          <div class="chip-row" role="radiogroup" aria-label="Filter by status">
            @for (f of filters(); track f.key) {
              <button
                type="button"
                class="filter-chip"
                role="radio"
                [attr.aria-checked]="filter() === f.key"
                [class.on]="filter() === f.key"
                (click)="filter.set(f.key)"
              >
                {{ f.label }} <span class="n">{{ f.count }}</span>
              </button>
            }
          </div>
        </div>

        @for (g of groups(); track g.key) {
          <section class="couple-group" [attr.aria-label]="g.couple">
            <h2 class="couple-h">{{ g.couple }}</h2>
            <div class="vote-list">
              @for (v of g.cards; track v.pollId) {
                <app-vote-card [v]="v" />
              }
            </div>
          </section>
        } @empty {
          <p class="muted no-match">
            No votes match.
            <button mat-button type="button" (click)="clear()">Clear filters</button>
          </p>
        }
      }

      @if (recent().length) {
        <section class="couple-group" aria-labelledby="recent-h">
          <h2 class="couple-h" id="recent-h">Recently viewed</h2>
          <div class="vote-list">
            @for (r of recent(); track r.pollId) {
              <div class="vote-card nk-card recent-card">
                <p class="vc-baby">{{ r.couple }}</p>
                <h3 class="vc-title">{{ r.title }}</h3>
                <p class="muted small">You haven't voted in this poll on this account.</p>
                <div class="vc-actions">
                  <a mat-flat-button [routerLink]="['/p', r.pollId]"><mat-icon>how_to_vote</mat-icon> Vote now</a>
                  <button mat-button type="button" (click)="dismiss(r)" [attr.aria-label]="'Remove ' + r.title + ' from recently viewed'">Remove</button>
                </div>
              </div>
            }
          </div>
        </section>
      }
    }
  `,
})
export class MyVotesPage {
  private readonly activity = inject(MyActivityService);

  /** Ticks every 30s so "closes in …" and statuses stay current. */
  private readonly now = signal(Date.now());
  protected readonly search = signal('');
  protected readonly filter = signal<Filter>('all');
  private readonly recentAll = signal<RecentPoll[]>(readRecentPolls());

  private readonly cards = toSignal(this.activity.voteCards$, { initialValue: undefined });

  protected readonly views = computed<VoteView[] | null | undefined>(() => {
    const cards = this.cards();
    if (!cards) return cards;
    const now = this.now();
    const owned = this.activity.ownedCoupleId();
    return cards
      .map((c) => toVoteView(c, now, owned))
      .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || b.sortAt - a.sortAt);
  });

  private readonly matchesFilter = (v: VoteView, f: Filter): boolean =>
    f === 'all' || v.status === f || (f === 'closed' && (v.status === 'paused' || v.status === 'gone'));

  protected readonly filters = computed(() => {
    const list = this.views() ?? [];
    const count = (f: Filter) => list.filter((v) => this.matchesFilter(v, f)).length;
    const all: { key: Filter; label: string; count: number }[] = [
      { key: 'all', label: 'All', count: list.length },
      { key: 'open', label: 'Open', count: count('open') },
      { key: 'closed', label: 'Closed', count: count('closed') },
      { key: 'revealed', label: 'Revealed', count: count('revealed') },
    ];
    // Keep "All" and the selected one; hide empty statuses.
    return all.filter((f) => f.key === 'all' || f.count > 0 || f.key === this.filter());
  });

  protected readonly groups = computed<Group[]>(() => {
    const q = this.search().trim().toLowerCase();
    const f = this.filter();
    const groups = new Map<string, Group>();
    for (const v of this.views() ?? []) {
      if (!this.matchesFilter(v, f)) continue;
      if (q && ![v.couple, v.title, v.baby, ...v.picks.map((p) => p.name)].some((s) => s.toLowerCase().includes(q))) continue;
      const g = groups.get(v.coupleKey) ?? { key: v.coupleKey, couple: v.couple, cards: [] };
      g.cards.push(v);
      groups.set(v.coupleKey, g);
    }
    return [...groups.values()];
  });

  /** Polls opened on this device that this account hasn't voted in. */
  protected readonly recent = computed(() => {
    const voted = new Set((this.views() ?? []).map((v) => v.pollId));
    return this.recentAll()
      .filter((r) => !voted.has(r.pollId))
      .slice(0, 5);
  });

  constructor() {
    const t = setInterval(() => this.now.set(Date.now()), 30_000);
    inject(DestroyRef).onDestroy(() => clearInterval(t));
  }

  protected clear(): void {
    this.search.set('');
    this.filter.set('all');
  }

  protected dismiss(r: RecentPoll): void {
    forgetPoll(r.pollId);
    this.recentAll.set(readRecentPolls());
  }
}
