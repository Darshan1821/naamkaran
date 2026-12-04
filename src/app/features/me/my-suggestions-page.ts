import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { distinctUntilChanged, map, of, switchMap } from 'rxjs';
import { Poll, SuggestionStatus } from '../../core/models/poll.model';
import { MyActivityService } from '../../core/services/my-activity.service';
import { formatDate } from '../../core/utils/date-utils';
import { EmptyState } from '../../shared/components/empty-state/empty-state';

type Filter = 'all' | SuggestionStatus;

const STATUS: Record<SuggestionStatus, { label: string; icon: string }> = {
  pending: { label: 'Pending', icon: 'hourglass_top' },
  approved: { label: 'Added', icon: 'check_circle' },
  rejected: { label: 'Not added', icon: 'cancel' },
};

/** Names this account suggested, across polls, with what the parents decided. */
@Component({
  selector: 'app-my-suggestions-page',
  imports: [RouterLink, MatButtonModule, MatIconModule, EmptyState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="me-head">
      <h1>My suggestions</h1>
      <p class="muted">Names you suggested to families, and whether they were added to the poll.</p>
    </header>

    @let list = rows();
    @if (list === undefined) {
      <div class="vote-list" aria-busy="true" aria-label="Loading your suggestions">
        @for (i of [1, 2, 3]; track i) {
          <div class="vote-card nk-card sk-card">
            <span class="skeleton" style="width: 40%; height: 20px"></span>
            <span class="skeleton" style="width: 70%; height: 14px"></span>
          </div>
        }
      </div>
    } @else if (list === null) {
      <div class="banner banner-warn" role="alert">
        <mat-icon>cloud_off</mat-icon>
        <span>We couldn't load your suggestions right now. Please try again in a moment.</span>
      </div>
    } @else if (!list.length) {
      <app-empty-state icon="lightbulb" title="No suggestions yet" message="On a poll page, use “Suggest a name” to send the parents an idea." />
    } @else {
      <div class="me-tools">
        <div class="chip-row" role="radiogroup" aria-label="Filter by status">
          @for (f of filters(); track f.key) {
            <button type="button" class="filter-chip" role="radio" [attr.aria-checked]="filter() === f.key" [class.on]="filter() === f.key" (click)="filter.set(f.key)">
              {{ f.label }} <span class="n">{{ f.count }}</span>
            </button>
          }
        </div>
      </div>
      <ul class="sugg-list">
        @for (r of shown(); track r.id) {
          <li class="sugg-card nk-card">
            <div class="vc-head">
              <strong class="sugg-name name-display">{{ r.name }}</strong>
              <span class="me-status" [class]="'me-status st-s-' + r.status">
                <mat-icon aria-hidden="true">{{ r.statusIcon }}</mat-icon>{{ r.statusLabel }}
              </span>
            </div>
            @if (r.reason) {
              <p class="sugg-reason">“{{ r.reason }}”</p>
            }
            <p class="muted small">
              @if (r.pollTitle) {
                <a [routerLink]="['/p', r.pollId]">{{ r.couple }} · {{ r.pollTitle }}</a>
              } @else {
                Poll no longer available
              }
              · {{ r.when }}
            </p>
          </li>
        }
      </ul>
    }
  `,
})
export class MySuggestionsPage {
  private readonly activity = inject(MyActivityService);
  protected readonly filter = signal<Filter>('all');

  private readonly polls = toSignal(
    toObservable(computed(() => (this.activity.suggestions() ?? []).map((s) => s.pollId).join('|'))).pipe(
      distinctUntilChanged(),
      switchMap((key) => (key ? this.activity.pollsById$(key.split('|')) : of(new Map<string, Poll | null>()))),
      map((m) => m as Map<string, Poll | null>),
    ),
    { initialValue: new Map<string, Poll | null>() },
  );

  protected readonly rows = computed(() => {
    const list = this.activity.suggestions();
    if (!list) return list;
    const polls = this.polls();
    return list.map((s) => {
      const p = polls.get(s.pollId);
      return {
        id: `${s.pollId}/${s.id}`,
        pollId: s.pollId,
        name: s.name,
        status: s.status,
        statusLabel: STATUS[s.status].label,
        statusIcon: STATUS[s.status].icon,
        reason: s.status === 'rejected' ? s.rejectReason : undefined,
        couple: p?.coupleDisplayName ?? '',
        pollTitle: p === null ? '' : (p?.title ?? '…'),
        when: s.createdAt ? `Suggested ${formatDate(s.createdAt, { day: 'numeric', month: 'short' })}` : 'Just now',
      };
    });
  });

  protected readonly filters = computed(() => {
    const list = this.rows() ?? [];
    const keys: Filter[] = ['all', 'pending', 'approved', 'rejected'];
    return keys
      .map((key) => ({
        key,
        label: key === 'all' ? 'All' : STATUS[key].label,
        count: key === 'all' ? list.length : list.filter((r) => r.status === key).length,
      }))
      .filter((f) => f.key === 'all' || f.count > 0 || f.key === this.filter());
  });

  protected readonly shown = computed(() => {
    const f = this.filter();
    return (this.rows() ?? []).filter((r) => f === 'all' || r.status === f);
  });
}
