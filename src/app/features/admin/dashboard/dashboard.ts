import { ChangeDetectionStrategy, Component, computed, effect, inject, linkedSignal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { catchError, of, switchMap } from 'rxjs';
import { Poll, PollName, Vote } from '../../../core/models/poll.model';
import { BreadcrumbService } from '../../../core/services/breadcrumb.service';
import { PollsService } from '../../../core/services/polls.service';
import { VotesService } from '../../../core/services/votes.service';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { KpiTile } from '../../../shared/components/kpi-tile/kpi-tile';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';
import { GettingStarted } from '../../family/getting-started';
import { AdminStore } from '../admin-store';
import { Workspace } from '../workspace';
import { PollStats } from '../polls/poll-stats';

export function pollOptionLabel(p: Poll): string {
  return `${p.coupleDisplayName} — ${p.babyLabel} — ${p.title}`;
}

@Component({
  selector: 'app-dashboard',
  imports: [
    PageHeader,
    KpiTile,
    PollStats,
    EmptyState,
    Skeleton,
    RouterLink,
    GettingStarted,
    MatAutocompleteModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatButtonModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      @if (ws.isAdmin) {
        <app-page-header title="Dashboard" subtitle="Live poll stats across all families" eyebrow="Overview" />
      } @else {
        <app-page-header title="Overview" subtitle="Your naming journey at a glance" eyebrow="Family portal" />
        <app-getting-started />
      }

      <div class="kpis">
        @if (ws.isAdmin) {
          <a class="kpi-link" routerLink="/admin/approvals">
            <app-kpi-tile label="Awaiting approval" icon="verified_user" [value]="approvals()" accent="#E8A33D" />
          </a>
          <app-kpi-tile label="Total couples" icon="family_restroom" [value]="couplesCount()" accent="#E8A33D" />
        }
        <app-kpi-tile label="Total babies" icon="child_care" [value]="babiesCount()" accent="#E9A6A6" />
        <app-kpi-tile label="Open polls" icon="how_to_vote" [value]="openPolls()" accent="#8FB9A8" />
        <app-kpi-tile label="Total votes" icon="ballot" [value]="totalVotes()" accent="#A9C8E8" />
        <app-kpi-tile label="Unique voters" icon="groups" [value]="uniqueVoters()" accent="#C9A9D6" />
        <app-kpi-tile label="Pending suggestions" icon="lightbulb" [value]="pending()" accent="#D97C8A" />
      </div>

      @if (store.polls() === undefined) {
        <app-skeleton variant="block" [count]="2" [height]="260" />
      } @else if (!store.polls()?.length) {
        @if (ws.isAdmin) {
          <app-empty-state icon="how_to_vote" title="No polls yet" message="Add a couple and a baby, then create your first naming poll.">
            <a mat-flat-button routerLink="/admin/couples"><mat-icon>add</mat-icon> Add a couple</a>
          </app-empty-state>
        } @else {
          <app-empty-state icon="how_to_vote" title="No polls yet" message="Live votes and charts appear here once you create and share a poll.">
            <a mat-flat-button routerLink="/family/babies"><mat-icon>child_care</mat-icon> Go to babies</a>
          </app-empty-state>
        }
      } @else {
        <section class="selector">
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="full-width">
            <mat-label>Poll</mat-label>
            <mat-icon matPrefix>search</mat-icon>
            <input
              matInput
              [matAutocomplete]="auto"
              [value]="query()"
              (input)="query.set($any($event.target).value)"
              (focus)="query.set('')"
              (blur)="resetQuery()"
            />
            <mat-autocomplete #auto="matAutocomplete" (optionSelected)="select($event.option.value)">
              @for (p of options(); track p.id) {
                <mat-option [value]="p.id">
                  <span class="status-chip" [class]="'status-chip ' + p.status">{{ p.status }}</span>
                  {{ label(p) }}
                </mat-option>
              }
            </mat-autocomplete>
          </mat-form-field>
          @if (selected(); as p) {
            <a mat-stroked-button [routerLink]="ws.pollLink(p.id)"><mat-icon>open_in_new</mat-icon> Open poll</a>
          }
        </section>

        @if (selected(); as p) {
          @if (names() === undefined || votes() === undefined) {
            <app-skeleton variant="block" [count]="2" [height]="240" />
          } @else {
            <app-poll-stats [poll]="p" [names]="names() ?? []" [votes]="votes() ?? []" />
          }
        }
      }
    </div>
  `,
  styles: `
    .kpis {
      display: grid;
      gap: 14px;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr));
      margin-bottom: 24px;
    }
    /* Phones: two compact tiles per row instead of seven full-width cards. */
    @media (max-width: 599.98px) {
      .kpis {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
      }
      /* An odd tile out spans the row instead of leaving a gap. */
      .kpis > :last-child:nth-child(odd) {
        grid-column: 1 / -1;
      }
    }
    .selector {
      display: flex;
      gap: 12px;
      align-items: center;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }
    .selector mat-form-field {
      flex: 1 1 320px;
    }
    .kpi-link {
      color: inherit;
      text-decoration: none;
      display: block;
    }
    mat-option .status-chip {
      margin-right: 8px;
      font-size: 0.75rem;
    }
  `,
})
export class Dashboard {
  protected readonly store = inject(AdminStore);
  protected readonly ws = inject(Workspace);
  private readonly pollsSvc = inject(PollsService);
  private readonly votesSvc = inject(VotesService);
  protected readonly label = pollOptionLabel;

  private readonly allVotes = toSignal<Vote[] | null | undefined>(
    this.store.allVotes$().pipe(catchError(() => of(null))),
    { initialValue: undefined },
  );

  protected readonly approvals = computed(() => (this.store.couples() === undefined ? null : this.store.pendingApprovals().length));
  protected readonly couplesCount = computed(() => this.store.couples()?.length ?? null);
  protected readonly babiesCount = computed(() => {
    const c = this.store.couples();
    return c ? c.reduce((s, x) => s + x.babyCount, 0) : null;
  });
  protected readonly openPolls = computed(() => {
    const p = this.store.polls();
    return p ? p.filter((x) => x.status === 'open').length : null;
  });
  protected readonly totalVotes = computed(() => this.allVotes()?.length ?? null);
  protected readonly uniqueVoters = computed(() => {
    const v = this.allVotes();
    return v ? new Set(v.map((x) => x.email || x.uid)).size : null;
  });
  protected readonly pending = computed(() => (this.store.pending() === undefined ? null : this.store.pendingCount()));

  /** Defaults to the most recent open poll. */
  protected readonly selectedId = linkedSignal<Poll[] | null | undefined, string | null>({
    source: this.store.polls,
    computation: (polls, previous) => {
      if (previous?.value && polls?.some((p) => p.id === previous.value)) return previous.value;
      return (polls?.find((p) => p.status === 'open') ?? polls?.[0])?.id ?? null;
    },
  });
  protected readonly selected = computed(() => this.store.polls()?.find((p) => p.id === this.selectedId()) ?? null);

  protected readonly query = signal('');
  protected readonly options = computed(() => {
    const q = this.query().trim().toLowerCase();
    const polls = this.store.polls() ?? [];
    return q ? polls.filter((p) => pollOptionLabel(p).toLowerCase().includes(q)) : polls;
  });

  protected readonly names = toSignal<PollName[] | null | undefined>(
    toObservable(this.selectedId).pipe(
      switchMap((id) => (id ? this.pollsSvc.names$(id).pipe(catchError(() => of(null))) : of(null))),
    ),
    { initialValue: undefined },
  );
  protected readonly votes = toSignal<Vote[] | null | undefined>(
    toObservable(this.selectedId).pipe(
      switchMap((id) => (id ? this.votesSvc.votes$(id).pipe(catchError(() => of(null))) : of(null))),
    ),
    { initialValue: undefined },
  );

  constructor() {
    inject(BreadcrumbService).set([{ label: this.ws.isAdmin ? 'Dashboard' : 'Overview' }]);
    effect(() => {
      const p = this.selected();
      if (p) this.query.set(pollOptionLabel(p));
    });
  }

  protected select(id: string): void {
    this.selectedId.set(id);
    const p = this.store.polls()?.find((x) => x.id === id);
    if (p) this.query.set(pollOptionLabel(p));
  }

  protected resetQuery(): void {
    setTimeout(() => {
      const p = this.selected();
      if (p) this.query.set(pollOptionLabel(p));
    }, 200);
  }
}
