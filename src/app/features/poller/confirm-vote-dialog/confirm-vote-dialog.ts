import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';

export interface ConfirmVoteData {
  names: string[];
  /** Changing an existing vote rather than voting for the first time. */
  updating?: boolean;
}

@Component({
  selector: 'app-confirm-vote-dialog',
  imports: [MatDialogModule, MatButtonModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ data.updating ? 'Update your vote?' : 'Ready to vote?' }}</h2>
    <mat-dialog-content>
      <p class="muted">{{ data.updating ? 'Your new picks' : 'You picked' }}: {{ data.names.length }} {{ data.names.length === 1 ? 'name' : 'names' }}</p>
      <ul class="picked">
        @for (n of data.names; track n; let i = $index) {
          <li class="name-display" animate.enter="enter-pop" [style.animation-delay.ms]="i * 70">
            <mat-icon class="icon-filled">favorite</mat-icon>{{ n }}
          </li>
        }
      </ul>
      <p class="banner"><mat-icon>edit_note</mat-icon> You can change your vote until the poll closes.</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button [mat-dialog-close]="false">Go back</button>
      <button mat-flat-button [mat-dialog-close]="true" cdkFocusInitial>
        <mat-icon>how_to_vote</mat-icon> {{ data.updating ? 'Update my vote' : 'Submit my vote' }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .picked {
      list-style: none;
      padding: 0;
      margin: 0 0 16px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .picked li {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 1.5rem;
      font-weight: 600;
    }
    .picked mat-icon {
      color: var(--nk-rose-deep);
    }
  `,
})
export class ConfirmVoteDialog {
  protected readonly data = inject<ConfirmVoteData>(MAT_DIALOG_DATA);
}
