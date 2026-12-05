import { ChangeDetectionStrategy, Component, computed, inject, Injectable, signal } from '@angular/core';
import { TPipe } from '../../../core/i18n/t.pipe';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { firstValueFrom } from 'rxjs';

export interface ConfirmData {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  icon?: string;
  /** When set, the user must type this exact text to enable the confirm button. */
  requireText?: string;
  /** Optional free-text input (e.g. a reject reason). The dialog then resolves with the text. */
  inputLabel?: string;
}

@Component({
  selector: 'app-confirm-dialog',
  imports: [TPipe, MatDialogModule, MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title class="title">
      @if (data.icon || data.danger) {
        <mat-icon [class.danger]="data.danger">{{ data.icon ?? 'warning' }}</mat-icon>
      }
      {{ data.title | t }}
    </h2>
    <mat-dialog-content>
      <p class="msg">{{ data.message | t }}</p>
      @if (data.requireText) {
        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="full-width">
          <mat-label>Type “{{ data.requireText }}” to confirm</mat-label>
          <input matInput [ngModel]="typed()" (ngModelChange)="typed.set($event)" autocomplete="off" cdkFocusInitial />
        </mat-form-field>
      }
      @if (data.inputLabel) {
        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="full-width">
          <mat-label>{{ data.inputLabel }}</mat-label>
          <textarea matInput rows="2" maxlength="300" [ngModel]="typed()" (ngModelChange)="typed.set($event)"></textarea>
        </mat-form-field>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button [mat-dialog-close]="undefined">{{ (data.cancelText ?? 'Cancel') | t }}</button>
      <button
        mat-flat-button
        [class.danger-btn]="data.danger"
        [disabled]="!canConfirm()"
        [mat-dialog-close]="data.inputLabel ? { text: typed() } : true"
      >
        {{ (data.confirmText ?? 'Confirm') | t }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .title {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .danger {
      color: var(--mat-sys-error);
    }
    .msg {
      margin-top: 0;
      white-space: pre-line;
    }
    .danger-btn:not([disabled]) {
      --mat-button-filled-container-color: var(--mat-sys-error);
      --mat-button-filled-label-text-color: var(--mat-sys-on-error);
    }
  `,
})
export class ConfirmDialog {
  protected readonly data = inject<ConfirmData>(MAT_DIALOG_DATA);
  protected readonly typed = signal('');
  protected readonly canConfirm = computed(
    () => !this.data.requireText || this.typed().trim().toLowerCase() === this.data.requireText.trim().toLowerCase(),
  );
}

@Injectable({ providedIn: 'root' })
export class ConfirmService {
  private readonly dialog = inject(MatDialog);

  async confirm(data: ConfirmData): Promise<boolean> {
    const ref = this.dialog.open<ConfirmDialog, ConfirmData, boolean>(ConfirmDialog, {
      data,
      width: '440px',
      maxWidth: '94vw',
      autoFocus: data.requireText ? 'first-tabbable' : 'dialog',
    });
    return (await firstValueFrom(ref.afterClosed())) === true;
  }

  /** Confirm with an optional text input. Resolves to the text, or null when cancelled. */
  async prompt(data: ConfirmData & { inputLabel: string }): Promise<string | null> {
    const ref = this.dialog.open<ConfirmDialog, ConfirmData, { text: string }>(ConfirmDialog, {
      data,
      width: '440px',
      maxWidth: '94vw',
    });
    const res = await firstValueFrom(ref.afterClosed());
    return res ? res.text : null;
  }
}
