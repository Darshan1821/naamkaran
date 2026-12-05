import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { PrefsSync } from '../../core/services/prefs-sync.service';
import { ToastService } from '../../core/services/toast.service';
import { errorCode } from '../../core/utils/error-messages';
import { TextSizeStepper } from '../../shared/components/theme-picker/text-size-stepper';
import { ThemePicker } from '../../shared/components/theme-picker/theme-picker';
import { ThemeToggle } from '../../shared/components/theme-picker/theme-toggle';
import { ComfortMenu } from '../../shared/components/theme-picker/comfort-menu';
import { TPipe } from '../../core/i18n/t.pipe';
import { InitialsPipe } from '../../shared/pipes/initials.pipe';
import { AccountActions, maskEmail } from './account-items';
import { AccountSheet } from './account-sheet';

/**
 * Header account slot. Signed out: "Sign in". Google account: avatar that opens the account menu
 * (a menu on larger screens, a bottom sheet on phones). Admin password session: "Admin".
 * Loaded with @defer so the landing page doesn't download Firebase for first-time visitors.
 */
@Component({
  selector: 'app-account-button',
  imports: [NgTemplateOutlet, RouterLink, MatButtonModule, MatIconModule, MatMenuModule, MatDividerModule, MatProgressSpinnerModule, ThemePicker, ThemeToggle, ComfortMenu, TextSizeStepper, InitialsPipe, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let u = actions.auth.user();
    @if (u === undefined) {
      <span class="avatar avatar-sm skeleton" aria-hidden="true"></span>
    } @else if (u && actions.auth.isGoogleUser()) {
      <!-- Larger screens: dropdown menu. -->
      <button mat-icon-button class="acct-btn only-wide" [matMenuTriggerFor]="menu" [attr.aria-label]="'Account: ' + (u.displayName || u.email)">
        <ng-container [ngTemplateOutlet]="avatar" />
      </button>
      <!-- Phones: bottom sheet. -->
      <button mat-icon-button class="acct-btn only-phone" (click)="openSheet()" aria-haspopup="dialog" [attr.aria-label]="'Account: ' + (u.displayName || u.email)">
        <ng-container [ngTemplateOutlet]="avatar" />
      </button>

      <ng-template #avatar>
        <span class="avatar avatar-sm">
          @if (u.photoURL) {
            <img [src]="u.photoURL" alt="" referrerpolicy="no-referrer" />
          } @else {
            {{ u.displayName ?? u.email | initials }}
          }
        </span>
      </ng-template>

      <mat-menu #menu="matMenu" xPosition="before" class="nk-account-menu">
        <div class="acct-head">
          <ng-container [ngTemplateOutlet]="avatar" />
          <span class="acct-head-text">
            <strong>{{ u.displayName || 'Signed in' }}</strong>
            <span class="muted small">{{ mask(u.email) }}</span>
          </span>
        </div>
        <mat-divider />
        @for (l of actions.links(); track l.link) {
          <a mat-menu-item [routerLink]="l.link">
            <mat-icon>{{ l.icon }}</mat-icon>
            <span>{{ l.label }}</span>
            @if (l.badge) {
              <span class="acct-count">&nbsp;· {{ l.badge }}</span>
            }
          </a>
        }
        <mat-divider />
        <!-- Clicks inside the picker must not close the menu. -->
        <div class="acct-theme" (click)="$event.stopPropagation()" (keydown)="$event.stopPropagation()">
          <span class="small muted">Theme</span>
          <app-theme-picker />
          <span class="small muted">Text size</span>
          <app-text-size-stepper />
        </div>
        <mat-divider />
        @for (f of actions.feedbackItems; track f.type) {
          <button mat-menu-item (click)="actions.sendFeedback(f.type)"><mat-icon>{{ f.icon }}</mat-icon><span>{{ f.label }}</span></button>
        }
        <a mat-menu-item routerLink="/about"><mat-icon>info</mat-icon><span>About Naamkaran</span></a>
        <mat-divider />
        <button mat-menu-item (click)="actions.switchAccount()"><mat-icon>swap_horiz</mat-icon><span>Switch account</span></button>
        <button mat-menu-item (click)="actions.signOut()"><mat-icon>logout</mat-icon><span>Sign out</span></button>
      </mat-menu>
    } @else if (u && actions.auth.isPasswordUser()) {
      <app-theme-toggle />
      <a mat-button routerLink="/admin"><mat-icon>admin_panel_settings</mat-icon> Admin</a>
    } @else {
      <app-comfort-menu />
      <button mat-flat-button class="sign-in" (click)="signIn()" [disabled]="busy()" [attr.aria-busy]="busy()">
        @if (busy()) {
          <mat-spinner diameter="16" strokeWidth="2.5" />
        }
        {{ 'Sign in' | t }}
      </button>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .acct-btn {
      --mat-icon-button-state-layer-size: 44px;
      padding: 0;
      display: inline-grid;
      place-items: center;
    }
    .only-phone {
      display: none;
    }
    @media (max-width: 599.98px) {
      .only-wide {
        display: none;
      }
      .only-phone {
        display: inline-grid;
      }
    }
    .sign-in {
      --mat-button-filled-container-height: 36px;
    }
  `,
})
export class AccountButton {
  protected readonly actions = inject(AccountActions);
  private readonly sheet = inject(MatBottomSheet);
  private readonly toast = inject(ToastService);
  protected readonly busy = signal(false);
  protected readonly mask = maskEmail;
  // Starts syncing preferences with the account as soon as the header knows who's signed in.
  private readonly sync = inject(PrefsSync);

  protected openSheet(): void {
    this.sheet.open(AccountSheet, { panelClass: 'nk-account-sheet', ariaLabel: 'Your account' });
  }

  protected async signIn(): Promise<void> {
    this.busy.set(true);
    try {
      await this.actions.auth.signInWithGoogle();
    } catch (err) {
      if (errorCode(err) !== 'auth/popup-closed-by-user') this.toast.error(err, 'Sign-in didn’t work. Please try again.');
    } finally {
      this.busy.set(false);
    }
  }
}
