import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { TPipe } from '../../../core/i18n/t.pipe';
import { PrefsService } from '../../../core/services/prefs.service';
import { TextSizeStepper } from './text-size-stepper';
import { ThemePicker } from './theme-picker';

/**
 * "Text & display" for visitors who aren't signed in (signed-in pollers have the same in the
 * account menu and on Profile). Saved on this device only, by PrefsService.
 */
@Component({
  selector: 'app-comfort-menu',
  imports: [TPipe, MatButtonModule, MatIconModule, MatMenuModule, MatSlideToggleModule, ThemePicker, TextSizeStepper],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button mat-icon-button type="button" [matMenuTriggerFor]="menu" [attr.aria-label]="'Text & display' | t">
      <mat-icon>text_fields</mat-icon>
    </button>
    <mat-menu #menu="matMenu" xPosition="before" class="nk-comfort-menu">
      <!-- Clicks inside must not close the menu. -->
      <div class="cm" (click)="$event.stopPropagation()" (keydown)="$event.stopPropagation()">
        <strong class="cm-title">{{ 'Text & display' | t }}</strong>
        <span class="small muted">{{ 'Theme' | t }}</span>
        <app-theme-picker />
        <span class="small muted">{{ 'Text size' | t }}</span>
        <app-text-size-stepper />
        <mat-slide-toggle [checked]="prefs.motion() === 'reduced'" (change)="prefs.update({ motion: $event.checked ? 'reduced' : 'system' })">
          {{ 'Reduce motion' | t }}
        </mat-slide-toggle>
        <mat-slide-toggle [checked]="prefs.contrast()" (change)="prefs.update({ contrast: $event.checked })">
          {{ 'High contrast' | t }}
        </mat-slide-toggle>
        <span class="small muted">{{ 'Saved on this device.' | t }}</span>
      </div>
    </mat-menu>
  `,
  styles: `
    .cm {
      display: grid;
      gap: 8px;
      padding: 12px 16px;
      min-width: 260px;
    }
    .cm-title {
      font-size: 1rem;
    }
    mat-slide-toggle {
      min-height: 44px;
      display: flex;
      align-items: center;
    }
  `,
})
export class ComfortMenu {
  protected readonly prefs = inject(PrefsService);
}
