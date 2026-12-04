import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { ACCENT_COLORS, APPROVAL_LABELS, ApprovalStatus, Couple } from '../../../core/models/couple.model';
import { ReviewAction } from '../../../core/services/couples.service';
import { BreadcrumbService } from '../../../core/services/breadcrumb.service';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';
import { InitialsPipe } from '../../../shared/pipes/initials.pipe';
import { RelativeTimePipe } from '../../../shared/pipes/relative-time.pipe';
import { AdminStore } from '../admin-store';
import { ApprovalActions } from './approval-actions';

/** Admin queue of self-registered couples by approval status. */
@Component({
  selector: 'app-approvals-page',
  imports: [
    RouterLink,
    MatButtonModule,
    MatCheckboxModule,
    MatChipsModule,
    MatIconModule,
    MatTooltipModule,
    PageHeader,
    EmptyState,
    Skeleton,
    InitialsPipe,
    RelativeTimePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <app-page-header title="Approvals" subtitle="Families who signed up and want to run their own naming poll" eyebrow="Couples" />

      <mat-chip-listbox aria-label="Filter by status" [value]="status()" (change)="setStatus($event.value)">
        @for (s of statuses; track s) {
          <mat-chip-option [value]="s">{{ labels[s] }} ({{ counts()[s] }})</mat-chip-option>
        }
      </mat-chip-listbox>

      @if (rows().length && (status() === 'pending' || status() === 'rejected')) {
        <div class="bulk row">
          <mat-checkbox [checked]="allSelected()" [indeterminate]="selected().size > 0 && !allSelected()" (change)="toggleAll($event.checked)">
            {{ selected().size ? selected().size + ' selected' : 'Select all' }}
          </mat-checkbox>
          <span class="spacer"></span>
          @if (selected().size) {
            @if (status() === 'pending') {
              <button mat-stroked-button (click)="bulk('reject')" [disabled]="busy()"><mat-icon>close</mat-icon> Reject</button>
            }
            <button mat-flat-button (click)="bulk('approve')" [disabled]="busy()"><mat-icon>verified</mat-icon> Approve</button>
          }
        </div>
      }

      @if (store.couples() === undefined) {
        <app-skeleton variant="rows" [count]="4" />
      } @else if (!rows().length) {
        <app-empty-state
          icon="verified_user"
          [title]="status() === 'pending' ? 'No one is waiting' : 'Nothing here'"
          [message]="status() === 'pending' ? 'New family sign-ups appear here in real time.' : ''"
        />
      } @else {
        <ul class="list">
          @for (c of rows(); track c.id) {
            <li class="nk-card item" animate.enter="enter-fade">
              @if (status() === 'pending' || status() === 'rejected') {
                <mat-checkbox [checked]="selected().has(c.id)" (change)="toggle(c.id, $event.checked)" [aria-label]="'Select ' + c.partner1Name" />
              }
              <span class="avatar" [style.background]="colors[c.coverColor].bg" [style.color]="colors[c.coverColor].fg">
                {{ c.partner1Name | initials: c.partner2Name }}
              </span>
              <div class="main">
                <a class="title" [routerLink]="['/admin/couples', c.id]">{{ c.partner1Name }} &amp; {{ c.partner2Name }}</a>
                @if (c.resubmittedAt) {
                  <span class="tag tag-warn">Resubmitted</span>
                }
                <div class="muted small">
                  {{ c.familyName ? c.familyName + ' family · ' : '' }}{{ c.city ? c.city + ' · ' : '' }}
                  Google: {{ c.ownerEmails.join(', ') || '—' }}
                  @if (c.email) { · contact {{ c.email }} }
                  · {{ (c.resubmittedAt ?? c.submittedAt ?? c.createdAt) | relativeTime }}
                </div>
                @if (c.teamNote) {
                  <blockquote class="note">“{{ c.teamNote }}”</blockquote>
                }
                @if (c.rejectReason && c.approvalStatus === 'rejected') {
                  <div class="muted small">Reason: {{ c.rejectReason }}</div>
                }
              </div>
              <div class="actions">
                @switch (c.approvalStatus) {
                  @case ('pending') {
                    <button mat-icon-button (click)="act(c, 'reject')" [disabled]="busy()" matTooltip="Reject" aria-label="Reject"><mat-icon>close</mat-icon></button>
                    <button mat-flat-button (click)="act(c, 'approve')" [disabled]="busy()"><mat-icon>verified</mat-icon> Approve</button>
                  }
                  @case ('rejected') {
                    <button mat-stroked-button (click)="act(c, 'approve')" [disabled]="busy()">Approve</button>
                  }
                  @case ('approved') {
                    <button mat-button (click)="act(c, 'suspend')" [disabled]="busy()"><mat-icon>block</mat-icon> Suspend</button>
                  }
                  @case ('suspended') {
                    <button mat-stroked-button (click)="act(c, 'reinstate')" [disabled]="busy()"><mat-icon>restart_alt</mat-icon> Reinstate</button>
                  }
                }
              </div>
            </li>
          }
        </ul>
      }
    </div>
  `,
  styles: `
    mat-chip-listbox {
      display: block;
      margin-bottom: 16px;
    }
    .bulk {
      margin-bottom: 12px;
    }
    .list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .item {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      flex-wrap: wrap;
    }
    .main {
      flex: 1 1 260px;
      min-width: 0;
    }
    .title {
      font-weight: 700;
      color: inherit;
      margin-right: 8px;
    }
    .note {
      margin: 6px 0 0;
      font-style: italic;
    }
    .actions {
      display: flex;
      gap: 6px;
      align-items: center;
    }
  `,
})
export class ApprovalsPage {
  protected readonly store = inject(AdminStore);
  private readonly actions = inject(ApprovalActions);
  protected readonly labels = APPROVAL_LABELS;
  protected readonly colors = ACCENT_COLORS;
  protected readonly statuses: readonly ApprovalStatus[] = ['pending', 'approved', 'rejected', 'suspended'];

  protected readonly status = signal<ApprovalStatus>('pending');
  protected readonly selected = signal<ReadonlySet<string>>(new Set());
  protected readonly busy = signal(false);

  protected readonly counts = computed(() => {
    const out: Record<ApprovalStatus, number> = { pending: 0, approved: 0, rejected: 0, suspended: 0 };
    for (const c of this.store.couples() ?? []) out[c.approvalStatus]++;
    return out;
  });

  /** Oldest request first for pending (fair queue); newest first otherwise. */
  protected readonly rows = computed(() => {
    const at = (c: Couple): number => (c.resubmittedAt ?? c.submittedAt ?? c.createdAt)?.getTime() ?? Date.now();
    const dir = this.status() === 'pending' ? 1 : -1;
    return (this.store.couples() ?? [])
      .filter((c) => c.approvalStatus === this.status())
      .sort((a, b) => dir * (at(a) - at(b)));
  });
  protected readonly allSelected = computed(() => this.rows().length > 0 && this.rows().every((c) => this.selected().has(c.id)));

  constructor() {
    inject(BreadcrumbService).set([{ label: 'Approvals' }]);
  }

  protected setStatus(s: ApprovalStatus | null): void {
    if (!s) return;
    this.status.set(s);
    this.selected.set(new Set());
  }

  protected toggle(id: string, on: boolean): void {
    const next = new Set(this.selected());
    if (on) next.add(id);
    else next.delete(id);
    this.selected.set(next);
  }

  protected toggleAll(on: boolean): void {
    this.selected.set(on ? new Set(this.rows().map((c) => c.id)) : new Set());
  }

  protected act(c: Couple, action: ReviewAction): Promise<void> {
    return this.runOn([c], action);
  }

  protected bulk(action: ReviewAction): Promise<void> {
    return this.runOn(
      this.rows().filter((c) => this.selected().has(c.id)),
      action,
    );
  }

  private async runOn(list: Couple[], action: ReviewAction): Promise<void> {
    this.busy.set(true);
    try {
      if (await this.actions.run(list, action)) this.selected.set(new Set());
    } finally {
      this.busy.set(false);
    }
  }
}
