import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { TPipe } from '../../../core/i18n/t.pipe';
import { PrefsService } from '../../../core/services/prefs.service';
import { ThemePreference, ThemeService } from '../../../core/services/theme.service';

/** Light / Dark / Auto segmented control. */
@Component({
  selector: 'app-theme-picker',
  imports: [TPipe, MatButtonToggleModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <mat-button-toggle-group
      class="theme-picker"
      [value]="theme.preference()"
      (change)="prefs.update({ theme: $event.value })"
      [attr.aria-label]="'Appearance' | t"
      hideSingleSelectionIndicator
    >
      @for (o of options; track o.value) {
        <mat-button-toggle [value]="o.value" [attr.aria-label]="o.aria | t">
          <mat-icon>{{ o.icon }}</mat-icon><span>{{ o.label | t }}</span>
        </mat-button-toggle>
      }
    </mat-button-toggle-group>
  `,
  styles: `
    :host {
      display: block;
    }
    .theme-picker {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      width: 100%;
      border-radius: 999px;
    }
    .theme-picker {
      --mat-button-toggle-height: 44px;
      --mat-button-toggle-selected-state-background-color: color-mix(in srgb, var(--nk-marigold) 26%, var(--nk-surface));
      --mat-button-toggle-selected-state-text-color: var(--nk-ink);
    }
    mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
      margin-right: 6px;
      vertical-align: -3px;
    }
  `,
})
export class ThemePicker {
  protected readonly theme = inject(ThemeService);
  protected readonly prefs = inject(PrefsService);
  protected readonly options: { value: ThemePreference; label: string; icon: string; aria: string }[] = [
    { value: 'light', label: 'Light', icon: 'light_mode', aria: 'Light theme' },
    { value: 'dark', label: 'Dark', icon: 'dark_mode', aria: 'Dark theme' },
    { value: 'system', label: 'Auto', icon: 'brightness_auto', aria: 'Match device theme' },
  ];
}
