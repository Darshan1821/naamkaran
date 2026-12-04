import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { formatDateTime } from '../../core/utils/date-utils';
import { Workspace } from '../admin/workspace';

const WELCOME_KEY = 'naamkaran-welcome-seen-';

/** Approval status of the couple, shown on every family-portal page. */
@Component({
  selector: 'app-family-status-banner',
  imports: [RouterLink, MatButtonModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (ws.couple(); as c) {
      @switch (c.approvalStatus) {
        @case ('pending') {
          <div class="banner status pending" role="status">
            <mat-icon>hourglass_top</mat-icon>
            <div class="spacer">
              <strong>Your profile is awaiting approval.</strong>
              You can edit your details now; babies and polls unlock once the Naamkaran team approves you.
              @if (c.resubmittedAt ?? c.submittedAt; as at) {
                <span class="muted small">Submitted {{ fmt(at) }}.</span>
              }
            </div>
          </div>
        }
        @case ('rejected') {
          <div class="banner banner-error status" role="alert">
            <mat-icon>edit_note</mat-icon>
            <div class="spacer">
              <strong>Your profile needs a few changes.</strong>
              @if (c.rejectReason) {
                Reason: “{{ c.rejectReason }}”.
              }
              Update your details and resubmit for review.
            </div>
            <a mat-flat-button routerLink="/family/profile">Edit &amp; resubmit</a>
          </div>
        }
        @case ('suspended') {
          <div class="banner banner-error status" role="alert">
            <mat-icon>block</mat-icon>
            <div class="spacer">
              <strong>Your profile is suspended.</strong>
              Everything is read-only for now. Your existing poll links keep working. Contact the Naamkaran team for help.
            </div>
          </div>
        }
        @case ('approved') {
          @if (showWelcome()) {
            <div class="banner banner-info status" role="status" animate.enter="enter-fade">
              <mat-icon>celebration</mat-icon>
              <div class="spacer">
                <strong>You're approved 🎉</strong>
                {{ c.welcomeNote || 'Add your baby, then create a poll and share it with family.' }}
              </div>
              <button mat-button (click)="dismiss()">Got it</button>
            </div>
          }
        }
      }
    }
  `,
  styles: `
    .status {
      margin: 16px clamp(12px, 3vw, 32px) 0;
      align-items: flex-start;
      flex-wrap: wrap;
    }
    .pending {
      background: color-mix(in srgb, var(--nk-marigold) 18%, var(--nk-surface));
    }
    .small {
      display: block;
      margin-top: 2px;
    }
  `,
})
export class FamilyStatusBanner {
  protected readonly ws = inject(Workspace);
  protected readonly fmt = formatDateTime;
  private readonly dismissed = signal(this.readSeen());

  protected readonly showWelcome = computed(() => !this.dismissed() && this.ws.couple()?.approvalStatus === 'approved');

  protected dismiss(): void {
    this.dismissed.set(true);
    try {
      localStorage.setItem(WELCOME_KEY + this.ws.coupleId, '1');
    } catch {
      /* private mode: dismissed for this session only */
    }
  }

  private readSeen(): boolean {
    try {
      return localStorage.getItem(WELCOME_KEY + this.ws.coupleId) === '1';
    } catch {
      return false;
    }
  }
}
