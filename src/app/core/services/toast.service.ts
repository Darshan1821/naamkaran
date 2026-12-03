import { inject, Injectable } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { friendlyError } from '../utils/error-messages';

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly snack = inject(MatSnackBar);

  success(message: string, action = 'OK'): void {
    this.snack.open(message, action, { duration: 3500, panelClass: 'toast-success' });
  }

  info(message: string, action = 'OK'): void {
    this.snack.open(message, action, { duration: 3500 });
  }

  error(errOrMessage: unknown, fallback?: string): void {
    const message = typeof errOrMessage === 'string' ? errOrMessage : friendlyError(errOrMessage, fallback);
    if (typeof errOrMessage !== 'string') console.error(errOrMessage);
    this.snack.open(message, 'Dismiss', { duration: 6000, panelClass: 'toast-error', politeness: 'assertive' });
  }
}
