import { inject, Injectable } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { I18n } from '../i18n/i18n.service';
import { friendlyError } from '../utils/error-messages';

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly snack = inject(MatSnackBar);
  /** On poll pages, fixed messages (and friendly errors) are shown in the guest's language. */
  private readonly i18n = inject(I18n);

  success(message: string, action = 'OK'): void {
    this.snack.open(this.i18n.t(message), this.i18n.t(action), { duration: 3500, panelClass: 'toast-success' });
  }

  info(message: string, action = 'OK'): void {
    this.snack.open(this.i18n.t(message), this.i18n.t(action), { duration: 3500 });
  }

  /** A success toast with an action (e.g. Undo). Resolves true if the person tapped it. */
  withAction(message: string, action: string, duration = 8000): Promise<boolean> {
    const ref = this.snack.open(this.i18n.t(message), this.i18n.t(action), { duration, panelClass: 'toast-success' });
    return new Promise((resolve) => ref.afterDismissed().subscribe((d) => resolve(d.dismissedByAction)));
  }

  error(errOrMessage: unknown, fallback?: string): void {
    const message = typeof errOrMessage === 'string' ? errOrMessage : friendlyError(errOrMessage, fallback);
    if (typeof errOrMessage !== 'string') console.error(errOrMessage);
    this.snack.open(this.i18n.t(message), this.i18n.t('Dismiss'), { duration: 6000, panelClass: 'toast-error', politeness: 'assertive' });
  }
}
