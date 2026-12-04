import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatBottomSheetRef } from '@angular/material/bottom-sheet';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TextSizeStepper } from '../../shared/components/theme-picker/text-size-stepper';
import { ThemePicker } from '../../shared/components/theme-picker/theme-picker';
import { InitialsPipe } from '../../shared/pipes/initials.pipe';
import { FeedbackType } from '../../core/models/feedback.model';
import { AccountActions, maskEmail } from './account-items';

/** Phones: the account menu as a bottom sheet. */
@Component({
  selector: 'app-account-sheet',
  imports: [RouterLink, MatIconModule, ThemePicker, TextSizeStepper, InitialsPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (actions.auth.user(); as u) {
      <div class="who">
        <span class="avatar avatar-lg">
          @if (u.photoURL) {
            <img [src]="u.photoURL" alt="" referrerpolicy="no-referrer" />
          } @else {
            {{ u.displayName ?? u.email | initials }}
          }
        </span>
        <span class="who-text">
          <strong>{{ u.displayName || 'Signed in' }}</strong>
          <span class="muted small">{{ mask(u.email) }}</span>
        </span>
      </div>
    }
    <nav class="links" aria-label="Your account">
      @for (l of actions.links(); track l.link) {
        <a class="sheet-row" [routerLink]="l.link" (click)="close()">
          <mat-icon aria-hidden="true">{{ l.icon }}</mat-icon>
          <span class="grow">{{ l.label }}</span>
          @if (l.badge) {
            <span class="count">{{ l.badge }}</span>
          }
          <mat-icon class="chev" aria-hidden="true">chevron_right</mat-icon>
        </a>
      }
    </nav>
    <div class="theme">
      <span class="small muted">Theme</span>
      <app-theme-picker />
      <span class="small muted">Text size</span>
      <app-text-size-stepper />
    </div>
    <nav class="links" aria-label="Help us improve">
      @for (f of actions.feedbackItems; track f.type) {
        <button type="button" class="sheet-row" (click)="feedback(f.type)">
          <mat-icon aria-hidden="true">{{ f.icon }}</mat-icon><span class="grow">{{ f.label }}</span>
        </button>
      }
      <a class="sheet-row" routerLink="/about" (click)="close()">
        <mat-icon aria-hidden="true">info</mat-icon><span class="grow">About Naamkaran</span>
        <mat-icon class="chev" aria-hidden="true">chevron_right</mat-icon>
      </a>
    </nav>
    <div class="links">
      <button type="button" class="sheet-row" (click)="switchAccount()">
        <mat-icon aria-hidden="true">swap_horiz</mat-icon><span class="grow">Switch account</span>
      </button>
      <button type="button" class="sheet-row" (click)="signOut()">
        <mat-icon aria-hidden="true">logout</mat-icon><span class="grow">Sign out</span>
      </button>
    </div>
  `,
  styles: `
    :host {
      display: block;
      padding: 4px 0 calc(8px + env(safe-area-inset-bottom));
    }
    .who {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 8px 8px 14px;
    }
    .who-text {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .who-text > * {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .links {
      border-top: 1px solid var(--nk-line);
      padding: 4px 0;
    }
    .theme {
      border-top: 1px solid var(--nk-line);
      padding: 12px 8px 14px;
      display: grid;
      gap: 8px;
    }
    .count {
      min-width: 22px;
      padding: 0 7px;
      height: 22px;
      border-radius: 11px;
      display: grid;
      place-items: center;
      font-size: 0.75rem;
      font-weight: 700;
      background: var(--nk-surface-2);
    }
    .chev {
      color: var(--nk-ink-soft);
    }
  `,
})
export class AccountSheet {
  protected readonly actions = inject(AccountActions);
  private readonly ref = inject(MatBottomSheetRef<AccountSheet>);
  protected readonly mask = maskEmail;

  protected close(): void {
    this.ref.dismiss();
  }

  protected feedback(type: FeedbackType): void {
    this.ref.dismiss();
    this.actions.sendFeedback(type);
  }

  protected async switchAccount(): Promise<void> {
    this.ref.dismiss();
    await this.actions.switchAccount();
  }

  protected async signOut(): Promise<void> {
    this.ref.dismiss();
    await this.actions.signOut();
  }
}
