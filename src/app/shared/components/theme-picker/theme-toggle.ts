import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { PrefsService } from '../../../core/services/prefs.service';
import { ThemeService } from '../../../core/services/theme.service';

/** Quick light/dark switch for headers. */
@Component({
  selector: 'app-theme-toggle',
  imports: [MatButtonModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button mat-icon-button type="button" (click)="prefs.update({ theme: theme.mode() === 'dark' ? 'light' : 'dark' })" [attr.aria-label]="theme.mode() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'">
      <mat-icon>{{ theme.mode() === 'dark' ? 'light_mode' : 'dark_mode' }}</mat-icon>
    </button>
  `,
})
export class ThemeToggle {
  protected readonly theme = inject(ThemeService);
  protected readonly prefs = inject(PrefsService);
}
