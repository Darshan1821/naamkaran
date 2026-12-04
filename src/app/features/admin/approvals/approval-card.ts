import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { APPROVAL_LABELS, Couple } from '../../../core/models/couple.model';
import { ReviewAction } from '../../../core/services/couples.service';
import { formatDateTime } from '../../../core/utils/date-utils';
import { ApprovalActions } from './approval-actions';

/** Admin: approval status of one couple, with the actions that apply to it. */
@Component({
  selector: 'app-approval-card',
  imports: [MatButtonModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let c = couple();
    <section [class]="'nk-card approval st-' + c.approvalStatus">
      <div class="row">
        <mat-icon>{{ c.origin === 'self' ? 'person_add' : 'admin_panel_settings' }}</mat-icon>
        <div class="spacer">
          <strong>{{ labels[c.approvalStatus] }}</strong>
          <span class="muted small">
            · {{ c.origin === 'self' ? 'Self-registered' : 'Added by an admin' }}
            @if (c.submittedAt) {
              · submitted {{ fmt(c.resubmittedAt ?? c.submittedAt) }}{{ c.resubmittedAt ? ' (resubmitted)' : '' }}
            }
            @if (c.reviewedAt) {
              · reviewed {{ fmt(c.reviewedAt) }} by {{ c.reviewedBy }}
            }
          </span>
        </div>
        @switch (c.approvalStatus) {
          @case ('pending') {
            <button mat-button (click)="act('reject')" [disabled]="busy()">Reject</button>
            <button mat-flat-button (click)="act('approve')" [disabled]="busy()"><mat-icon>verified</mat-icon> Approve</button>
          }
          @case ('rejected') {
            <button mat-flat-button (click)="act('approve')" [disabled]="busy()"><mat-icon>verified</mat-icon> Approve</button>
          }
          @case ('approved') {
            <button mat-button class="danger" (click)="act('suspend')" [disabled]="busy()"><mat-icon>block</mat-icon> Suspend</button>
          }
          @case ('suspended') {
            <button mat-flat-button (click)="act('reinstate')" [disabled]="busy()"><mat-icon>restart_alt</mat-icon> Reinstate</button>
          }
        }
      </div>
      @if (c.teamNote) {
        <blockquote class="note">“{{ c.teamNote }}”</blockquote>
      }
      @if (c.approvalStatus === 'rejected' && c.rejectReason) {
        <p class="muted small">Rejection reason: {{ c.rejectReason }}</p>
      }
    </section>
  `,
  styles: `
    .approval {
      margin-bottom: 20px;
      border-left: 5px solid var(--nk-line);
    }
    .st-pending {
      border-left-color: var(--nk-marigold);
    }
    .st-approved {
      border-left-color: var(--nk-sage-deep);
    }
    .st-rejected,
    .st-suspended {
      border-left-color: var(--mat-sys-error);
    }
    .row {
      flex-wrap: wrap;
    }
    .note {
      margin: 10px 0 0;
      font-style: italic;
    }
    .danger {
      color: var(--mat-sys-error);
    }
  `,
})
export class ApprovalCard {
  readonly couple = input.required<Couple>();
  private readonly actions = inject(ApprovalActions);
  protected readonly labels = APPROVAL_LABELS;
  protected readonly fmt = formatDateTime;
  protected readonly busy = signal(false);

  protected async act(action: ReviewAction): Promise<void> {
    this.busy.set(true);
    try {
      await this.actions.run([this.couple()], action);
    } finally {
      this.busy.set(false);
    }
  }
}
