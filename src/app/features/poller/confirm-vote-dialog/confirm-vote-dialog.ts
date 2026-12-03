import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';

export interface ConfirmVoteData {
  names: string[];
}

@Component({
  selector: 'app-confirm-vote-dialog',
  imports: [MatDialogModule, MatButtonModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>Ready to vote?</h2>
    <mat-dialog-content>
      <p class="muted">You picked {{ data.names.length }} {{ data.names.length === 1 ? 'name' : 'names' }}:</p>
      <ul class="picked">
        @for (n of data.names; track n; let i = $index) {
          <li class="name-display" animate.enter="enter-pop" [style.animation-delay.ms]="i * 70">
            <mat-icon class="icon-filled">favorite</mat-icon>{{ n }}
          </li>
        }
      </ul>
      <p class="banner"><mat-icon>lock</mat-icon> Votes can't be changed after submitting.</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button [mat-dialog-close]="false">Go back</button>
      <button mat-flat-button [mat-dialog-close]="true" cdkFocusInitial>
        <mat-icon>how_to_vote</mat-icon> Submit my vote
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
