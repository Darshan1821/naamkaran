import { computed, inject, Injectable } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { FeedbackType } from '../../core/models/feedback.model';
import { openFeedbackDialog } from '../../shared/components/feedback-dialog/feedback-dialog';
import { AuthService } from '../../core/services/auth.service';
import { MyActivityService } from '../../core/services/my-activity.service';
import { ToastService } from '../../core/services/toast.service';
import { errorCode, friendlyError } from '../../core/utils/error-messages';

export interface AccountLink {
  icon: string;
  label: string;
  link: string;
  badge?: number;
}

/** "darshana@gmail.com" → "d•••@gmail.com" (shown on screen, where others may see it). */
export function maskEmail(email: string | null | undefined): string {
  if (!email) return '';
  const [local, domain] = email.split('@');
  if (!domain) return email;
  return `${local.slice(0, 1)}•••@${domain}`;
}

/** Shared by the desktop account menu and the phone bottom sheet. */
@Injectable({ providedIn: 'root' })
export class AccountActions {
  readonly auth = inject(AuthService);
  private readonly activity = inject(MyActivityService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(MatDialog);

  /** Feedback, ideas and bug reports from the account menu (goes to the admin inbox). */
  readonly feedbackItems: readonly { type: FeedbackType; icon: string; label: string }[] = [
    { type: 'feedback', icon: 'chat', label: 'Send feedback' },
    { type: 'idea', icon: 'lightbulb', label: 'Suggest an idea' },
    { type: 'bug', icon: 'bug_report', label: 'Report a bug' },
  ];

  sendFeedback(type: FeedbackType): void {
    const coupleId = this.activity.ownedCoupleId();
    openFeedbackDialog(this.dialog, { context: coupleId ? 'family' : 'poller', coupleId, type });
  }

  readonly links = computed<AccountLink[]>(() => {
    const votes = this.activity.votes()?.length ?? 0;
    const ideas = this.activity.suggestions()?.length ?? 0;
    const list: AccountLink[] = [
      { icon: 'how_to_vote', label: 'My votes', link: '/me/votes', badge: votes },
      { icon: 'lightbulb', label: 'My suggestions', link: '/me/suggestions', badge: ideas },
      { icon: 'person', label: 'Profile', link: '/me' },
    ];
    if (this.activity.ownedCoupleId()) list.push({ icon: 'family_restroom', label: 'Family portal', link: '/family' });
    return list;
  });

  async switchAccount(): Promise<void> {
    try {
      await this.auth.switchGoogleAccount();
    } catch (err) {
      if (errorCode(err) !== 'auth/popup-closed-by-user') this.toast.error(friendlyError(err, 'Sign-in didn’t work. Please try again.'));
    }
  }

  async signOut(): Promise<void> {
    await this.auth.signOut();
    this.toast.info('Signed out');
    // Family/admin pages need an account; the public pages work signed out.
    if (/^\/(family|admin)/.test(this.router.url)) await this.router.navigateByUrl('/');
  }
}
