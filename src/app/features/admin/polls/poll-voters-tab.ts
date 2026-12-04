import { ChangeDetectionStrategy, Component, computed, inject, Injector, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { isPollAcceptingVotes, Poll, PollName, Vote } from '../../../core/models/poll.model';
import { ToastService } from '../../../core/services/toast.service';
import { RevealService } from '../../../core/services/reveal.service';
import { VotesService } from '../../../core/services/votes.service';
import { downloadCsv, slugify } from '../../../core/utils/csv-export';
import { relationShort } from '../../../core/models/relation.model';
import { formatDateTime } from '../../../core/utils/date-utils';
import { ConfirmService } from '../../../shared/components/confirm-dialog/confirm-dialog';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';
import { InitialsPipe } from '../../../shared/pipes/initials.pipe';
import { openAdminDialog } from '../admin-store';
import { RecordVoteData, RecordVoteDialog } from './record-vote-dialog';

interface VoterRow {
  vote: Vote;
  picks: string[];
}

@Component({
  selector: 'app-poll-voters-tab',
  imports: [MatTableModule, MatSortModule, MatFormFieldModule, MatInputModule, MatIconModule, MatButtonModule, MatTooltipModule, EmptyState, Skeleton, InitialsPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="row">
      <mat-form-field appearance="outline" subscriptSizing="dynamic" class="search">
        <mat-label>Search voters or names</mat-label>
        <mat-icon matPrefix>search</mat-icon>
        <input matInput [value]="search()" (input)="search.set($any($event.target).value)" />
      </mat-form-field>
      <span class="spacer"></span>
      @if (!readonly()) {
        <span [matTooltip]="accepting() ? '' : 'Votes can only be recorded while the poll is open'">
          <button mat-flat-button (click)="record()" [disabled]="!accepting() || !names().length">
            <mat-icon>how_to_vote</mat-icon> Record a vote
          </button>
        </span>
      }
      <button mat-stroked-button (click)="exportCsv()" [disabled]="!rows().length"><mat-icon>download</mat-icon> Export CSV</button>
    </div>

    @if (votes() === undefined) {
      <app-skeleton variant="rows" [count]="6" />
    } @else if (!votes()?.length) {
      <app-empty-state icon="groups" title="No voters yet" message="Share the poll link — voters appear here in real time." />
    } @else {
      <div class="table-wrap mobile-cards">
        <table mat-table [dataSource]="rows()" matSort (matSortChange)="sort.set($event)" matSortActive="createdAt" matSortDirection="desc">
          <ng-container matColumnDef="voter">
            <th mat-header-cell *matHeaderCellDef mat-sort-header="name">Voter</th>
            <td mat-cell *matCellDef="let r" class="cell-main">
              <div class="who">
                <span class="avatar">
                  @if (r.vote.photoURL) {
                    <img [src]="r.vote.photoURL" alt="" referrerpolicy="no-referrer" />
                  } @else {
                    {{ r.vote.displayName || r.vote.email | initials }}
                  }
                </span>
                <span class="who-text">
                  <strong>
                    {{ r.vote.displayName || '—' }}
                    @if (r.vote.relation) {
                      <span class="tag tag-relation">{{ relation(r.vote.relation) }}</span>
                    }
                  </strong>
                  @if (r.vote.source === 'proxy') {
                    <span class="muted small">
                      <span class="tag recorded">Recorded</span> by {{ r.vote.recordedByName || 'an admin' }}@if (r.vote.note) { · {{ r.vote.note }} }
                    </span>
                  } @else {
                    <span class="muted small">{{ r.vote.email }}</span>
                  }
                </span>
              </div>
            </td>
          </ng-container>
          <ng-container matColumnDef="picks">
            <th mat-header-cell *matHeaderCellDef>Picks</th>
            <td mat-cell *matCellDef="let r" data-label="Picks">
              <div class="picks">
                @for (p of r.picks; track p) {
                  <span class="tag">{{ p }}</span>
                }
              </div>
            </td>
          </ng-container>
          <ng-container matColumnDef="createdAt">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>Voted</th>
            <td mat-cell *matCellDef="let r" class="muted small nowrap" data-label="Voted">
              {{ fmt(r.vote.createdAt) }}
              @if (r.vote.updatedAt) {
                <br /><span class="changed">Changed {{ fmt(r.vote.updatedAt) }}</span>
              }
            </td>
          </ng-container>
          <ng-container matColumnDef="actions">
            <th mat-header-cell *matHeaderCellDef></th>
            <td mat-cell *matCellDef="let r" class="cell-actions">
              @if (!readonly() && canRemove()) {
                <button mat-icon-button (click)="remove(r.vote)" matTooltip="Remove vote" aria-label="Remove vote"><mat-icon>person_remove</mat-icon></button>
              }
            </td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="columns"></tr>
          <tr mat-row *matRowDef="let row; columns: columns"></tr>
        </table>
      </div>
    }
  `,
  styles: `
    .search {
      flex: 1 1 280px;
      max-width: 420px;
    }
    .who {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 6px 0;
    }
    .who-text {
      display: flex;
      flex-direction: column;
    }
    .picks {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
    .nowrap {
      white-space: nowrap;
    }
    .changed {
      color: var(--nk-gold-ink);
    }
    .recorded {
      font-size: 0.75rem;
      padding: 1px 8px;
    }
  `,
})
export class PollVotersTab {
  protected readonly relation = relationShort;
  readonly poll = input.required<Poll>();
  readonly names = input.required<readonly PollName[]>();
  readonly votes = input.required<Vote[] | null | undefined>();
  readonly readonly = input(false);
  /** Removing votes is for co-parents only (helpers can still record votes). */
  readonly canRemove = input(true);

  private readonly votesSvc = inject(VotesService);
  private readonly revealSvc = inject(RevealService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);

  protected readonly columns = ['voter', 'picks', 'createdAt', 'actions'];
  protected readonly fmt = formatDateTime;
  protected readonly search = signal('');
  protected readonly sort = signal<Sort>({ active: 'createdAt', direction: 'desc' });

  private readonly nameById = computed(() => new Map(this.names().map((n) => [n.id, n.name])));

  protected readonly rows = computed<VoterRow[]>(() => {
    const q = this.search().trim().toLowerCase();
    const byId = this.nameById();
    const rows = (this.votes() ?? []).map((vote) => ({
      vote,
      picks: vote.nameIds.map((id) => byId.get(id) ?? '(deleted name)'),
    }));
    const filtered = q
      ? rows.filter(
          (r) =>
            r.vote.displayName.toLowerCase().includes(q) ||
            (r.vote.relation ?? '').includes(q) ||
            r.vote.email.includes(q) ||
            (r.vote.recordedByName ?? '').toLowerCase().includes(q) ||
            (r.vote.note ?? '').toLowerCase().includes(q) ||
            r.picks.some((p) => p.toLowerCase().includes(q)),
        )
      : rows;
    const { active, direction } = this.sort();
    const dir = direction === 'asc' ? 1 : -1;
    if (!direction) return filtered;
    return [...filtered].sort((a, b) =>
      active === 'name'
        ? dir * (a.vote.displayName || a.vote.email).localeCompare(b.vote.displayName || b.vote.email)
        : dir * ((a.vote.createdAt?.getTime() ?? Date.now()) - (b.vote.createdAt?.getTime() ?? Date.now())),
    );
  });

  /** Recorded votes, like Google votes, are only accepted while the poll is open. */
  protected readonly accepting = computed(() => isPollAcceptingVotes(this.poll()));

  protected record(): void {
    openAdminDialog<RecordVoteDialog, RecordVoteData, boolean>(this.dialog, this.injector, RecordVoteDialog, {
      data: {
        poll: this.poll(),
        names: this.names(),
        existingVoters: (this.votes() ?? []).map((v) => v.displayName.trim().toLowerCase()).filter(Boolean),
      },
      width: '640px',
    });
  }

  protected exportCsv(): void {
    const rows = this.rows().map((r) => [
      r.vote.displayName,
      r.vote.relation ? relationShort(r.vote.relation) : '',
      r.vote.email,
      r.picks.join('; '),
      r.vote.createdAt?.toISOString() ?? '',
      r.vote.updatedAt?.toISOString() ?? '',
      r.vote.source === 'proxy' ? (r.vote.recordedByName ?? '') : '',
      r.vote.note ?? '',
    ]);
    downloadCsv(
      `${slugify(this.poll().title)}-voters.csv`,
      ['Name', 'Relation', 'Email', 'Picks', 'Voted at', 'Changed at', 'Recorded by', 'Note'],
      rows,
    );
  }

  protected async remove(v: Vote): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Remove this vote?',
      message:
        v.source === 'proxy'
          ? `The vote recorded for ${v.displayName} will be deleted and no longer counted. You can record it again while the poll is open.`
          : `${v.displayName || v.email}'s vote will be deleted and no longer counted. They'll be able to vote again while the poll is open.`,
      confirmText: 'Remove vote',
      danger: true,
    });
    if (!ok) return;
    try {
      await this.votesSvc.removeVote(this.poll().id, v);
      // A revealed (or scheduled) name shows vote numbers: bring them up to date too.
      const updated = this.poll().revealStatus !== 'none' && (await this.revealSvc.refreshStats(this.poll()).catch(() => false));
      this.toast.success(updated ? 'Vote removed. The reveal’s vote numbers were updated too.' : 'Vote removed');
    } catch (err) {
      this.toast.error(err);
    }
  }
}
