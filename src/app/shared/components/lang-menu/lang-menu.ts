import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { I18n, LANGS } from '../../../core/i18n/i18n.service';

/** Header button on poll pages: English · हिंदी · ગુજરાતી. Labels are in their own script so anyone can find theirs. */
@Component({
  selector: 'app-lang-menu',
  imports: [MatButtonModule, MatIconModule, MatMenuModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button mat-button class="lang-btn" [matMenuTriggerFor]="menu" [attr.aria-label]="'Language: ' + current().english">
      <mat-icon>translate</mat-icon>
      <span class="code" aria-hidden="true">{{ current().label }}</span>
    </button>
    <mat-menu #menu="matMenu" xPosition="before">
      @for (l of langs; track l.code) {
        <button mat-menu-item role="menuitemradio" [attr.aria-checked]="l.code === i18n.lang()" [attr.lang]="l.code" (click)="i18n.choose(l.code)">
          <mat-icon>{{ l.code === i18n.lang() ? 'radio_button_checked' : 'radio_button_unchecked' }}</mat-icon>
          {{ l.label }}
        </button>
      }
    </mat-menu>
  `,
  styles: `
    .lang-btn {
      min-width: 0;
      min-height: 44px;
      padding: 0 10px;
      --mat-button-text-label-text-color: var(--nk-ink);
    }
    .code {
      font-weight: 600;
    }
    @media (max-width: 399.98px) {
      .code {
        display: none;
      }
      .lang-btn mat-icon {
        margin: 0;
      }
    }
  `,
})
export class LangMenu {
  protected readonly i18n = inject(I18n);
  protected readonly langs = LANGS;
  protected readonly current = computed(() => LANGS.find((l) => l.code === this.i18n.lang()) ?? LANGS[0]);
}
