import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { Router, RouterLink } from '@angular/router';
import { effectiveStatus, PollStatus } from '../../../core/models/poll.model';
import { BreadcrumbService } from '../../../core/services/breadcrumb.service';
import { formatDate, formatDateTime } from '../../../core/utils/date-utils';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';
import { AdminStore } from '../admin-store';
import { Workspace } from '../workspace';

@Component({
  selector: 'app-polls-list',
  imports: [PageHeader, EmptyState, Skeleton, RouterLink, MatButtonModule, MatChipsModule, MatFormFieldModule, MatIconModule, MatSelectModule, MatTableModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <app-page-header title="Polls" [subtitle]="ws.isAdmin ? 'Every naming poll, across all families' : 'Your naming polls'">
        <a mat-stroked-button [routerLink]="ws.isAdmin ? '/admin/couples' : '/family/babies'"><mat-icon>add</mat-icon> New poll (pick a baby)</a>
      </app-page-header>

      <div class="filters">
        @if (ws.isAdmin) {
        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="couple-filter">
          <mat-label>Couple</mat-label>
          <mat-select [value]="coupleFilter()" (valueChange)="coupleFilter.set($event)">
            <mat-option [value]="null">All couples</mat-option>
            @for (c of store.couples() ?? []; track c.id) {
              <mat-option [value]="c.id">{{ c.partner1Name }} &amp; {{ c.partner2Name }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        }
        <mat-chip-listbox aria-label="Filter by status" [value]="statusFilter()" (change)="statusFilter.set($event.value ?? null)">
          <mat-chip-option value="open">Open</mat-chip-option>
          <mat-chip-option value="draft">Draft</mat-chip-option>
          <mat-chip-option value="closed">Closed</mat-chip-option>
        </mat-chip-listbox>
      </div>

      @if (store.polls() === undefined) {
        <app-skeleton variant="rows" [count]="6" />
      } @else if (!filtered().length) {
        <app-empty-state icon="how_to_vote" [title]="store.polls()?.length ? 'No polls match these filters' : 'No polls yet'"
          [message]="ws.isAdmin ? 'Polls are created from a baby’s page: Couples → couple → baby → Create poll.' : 'Polls are created from your baby’s page: Babies → baby → Create poll.'">
          <a mat-flat-button [routerLink]="ws.isAdmin ? '/admin/couples' : '/family/babies'">{{ ws.isAdmin ? 'Go to couples' : 'Go to babies' }}</a>
        </app-empty-state>
      } @else {
        <div class="table-wrap mobile-cards">
          <table mat-table [dataSource]="filtered()">
            <ng-container matColumnDef="title">
              <th mat-header-cell *matHeaderCellDef>Poll</th>
              <td mat-cell *matCellDef="let p" class="cell-main">
                <a class="title" [routerLink]="ws.pollLink(p.id)">{{ p.title }}</a>
                <div class="muted small">{{ p.coupleDisplayName }} · {{ p.babyLabel }}</div>
              </td>
            </ng-container>
            <ng-container matColumnDef="status">
              <th mat-header-cell *matHeaderCellDef>Status</th>
              <td mat-cell *matCellDef="let p" class="cell-aside"><span [class]="'status-chip ' + status(p)">{{ status(p) }}</span></td>
            </ng-container>
            <ng-container matColumnDef="window">
              <th mat-header-cell *matHeaderCellDef>Closes</th>
              <td mat-cell *matCellDef="let p" class="muted small" data-label="Closes">{{ p.closesAt ? fmtDt(p.closesAt) : '—' }}</td>
            </ng-container>
            <ng-container matColumnDef="reveal">
              <th mat-header-cell *matHeaderCellDef>Reveal</th>
              <td mat-cell *matCellDef="let p" class="small" data-label="Reveal">
                @switch (p.revealStatus) {
                  @case ('revealed') { <span class="tag tag-match">Revealed</span> }
                  @case ('scheduled') { <span class="tag tag-warn">Scheduled</span> }
                  @default { <span class="muted">—</span> }
                }
              </td>
            </ng-container>
            <ng-container matColumnDef="created">
              <th mat-header-cell *matHeaderCellDef>Created</th>
              <td mat-cell *matCellDef="let p" class="muted small" data-label="Created">{{ fmt(p.createdAt) }}</td>
            </ng-container>
            <tr mat-header-row *matHeaderRowDef="columns"></tr>
            <tr mat-row *matRowDef="let row; columns: columns" class="clickable" (click)="open(row.id)"></tr>
          </table>
        </div>
      }
    </div>
  `,
  styles: `
    .filters {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      align-items: center;
      margin-bottom: 16px;
    }
    .couple-filter {
      width: 260px;
    }
    @media (max-width: 599.98px) {
      .filters {
        justify-content: flex-start;
      }
      .couple-filter {
        width: 100%;
      }
    }
    .title {
      font-weight: 600;
      color: inherit;
    }
    .clickable {
      cursor: pointer;
    }
    .clickable:hover {
      background: var(--nk-surface-2);
    }
  `,
})
export class PollsList {
  protected readonly store = inject(AdminStore);
  protected readonly ws = inject(Workspace);
  private readonly router = inject(Router);
  protected readonly columns = ['title', 'status', 'window', 'reveal', 'created'];
  protected readonly fmt = formatDate;
  protected readonly fmtDt = formatDateTime;
  protected readonly status = effectiveStatus;

  protected readonly coupleFilter = signal<string | null>(null);
  protected readonly statusFilter = signal<PollStatus | null>(null);

  protected readonly filtered = computed(() =>
    (this.store.polls() ?? []).filter(
      (p) =>
        (!this.coupleFilter() || p.coupleId === this.coupleFilter()) &&
        (!this.statusFilter() || effectiveStatus(p) === this.statusFilter()),
    ),
  );

  constructor() {
    inject(BreadcrumbService).set([{ label: 'Polls' }]);
  }

  protected open(id: string): void {
    void this.router.navigate(this.ws.pollLink(id));
  }
}
