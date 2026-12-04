import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { Reveal, RevealStyle } from '../../../core/models/poll.model';
import { RevealExperience } from '../../poller/reveal/reveal-experience';

export interface RevealPreviewData {
  reveal: Reveal;
  coupleDisplayName: string;
  style: RevealStyle;
  showRashi: boolean;
}

/** Renders the real public reveal component so the admin sees exactly what guests will see. */
@Component({
  selector: 'app-reveal-preview-dialog',
  imports: [MatDialogModule, MatButtonModule, RevealExperience],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bar">
      <span class="eyebrow">Preview — this is what guests will see</span>
      <button mat-button mat-dialog-close>Close preview</button>
    </div>
    <mat-dialog-content class="preview">
      <app-reveal-experience
        [reveal]="data.reveal"
        [coupleDisplayName]="data.coupleDisplayName"
        [revealStyle]="data.style"
        [showRashi]="data.showRashi"
        [preview]="true"
      />
    </mat-dialog-content>
  `,
  styles: `
    .bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 8px 8px 20px;
    }
    .preview {
      padding: 0 !important;
      max-height: 82vh;
    }
  `,
})
export class RevealPreviewDialog {
  protected readonly data = inject<RevealPreviewData>(MAT_DIALOG_DATA);
}
