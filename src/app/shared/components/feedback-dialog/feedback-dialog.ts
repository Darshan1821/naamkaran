import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import {
  FEEDBACK_MAX,
  FEEDBACK_MIN,
  FEEDBACK_TYPE_INFO,
  FEEDBACK_TYPES,
  FeedbackContext,
  FeedbackType,
} from '../../../core/models/feedback.model';
import { AuthService } from '../../../core/services/auth.service';
import { FeedbackService } from '../../../core/services/feedback.service';
import { ToastService } from '../../../core/services/toast.service';

export interface FeedbackDialogData {
  context: FeedbackContext;
  coupleId?: string | null;
  type?: FeedbackType;
}

/** Opens the "Send feedback" dialog (account menu, family portal, About page). */
export function openFeedbackDialog(dialog: MatDialog, data: FeedbackDialogData) {
  return dialog.open(FeedbackDialog, { data, width: '560px', maxWidth: '94vw', autoFocus: 'textarea' });
}

@Component({
  selector: 'app-feedback-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule, MatProgressSpinnerModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>Send feedback</h2>
    <mat-dialog-content>
      <p class="muted intro">It goes straight to the person who builds Naamkaran. Thank you for helping make it better!</p>

      <div class="types" role="radiogroup" aria-label="What would you like to send?">
        @for (t of types; track t) {
          <label class="type" [class.on]="type() === t">
            <input type="radio" name="fb-type" class="cdk-visually-hidden" [value]="t" [checked]="type() === t" (change)="type.set(t)" />
            <mat-icon aria-hidden="true">{{ info[t].icon }}</mat-icon>
            <span>{{ info[t].short }}</span>
          </label>
        }
      </div>
      <p class="small muted hint">{{ info[type()].hint }}</p>

      <mat-form-field appearance="outline" subscriptSizing="dynamic" class="full">
        <mat-label>{{ type() === 'bug' ? 'What went wrong?' : type() === 'idea' ? 'Your idea' : 'Your feedback' }}</mat-label>
        <textarea
          matInput
          [formControl]="message"
          rows="6"
          [maxlength]="max"
          [placeholder]="info[type()].placeholder"
        ></textarea>
        <mat-hint align="end">{{ length() }} / {{ max }}</mat-hint>
        @if (message.hasError('minlength') || message.hasError('required')) {
          <mat-error>Please write at least {{ min }} characters</mat-error>
        }
      </mat-form-field>

      <p class="small muted note">
        <mat-icon class="inline" aria-hidden="true">info</mat-icon>
        We also send the page you're on and your browser type, so we can look into it. Sent as
        <strong>{{ who() }}</strong>.
      </p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close [disabled]="busy()">Cancel</button>
      <button mat-flat-button (click)="send()" [disabled]="busy()">
        @if (busy()) {
          <mat-spinner diameter="18" />
        } @else {
          <mat-icon>send</mat-icon>
        }
        Send
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .intro {
      margin: 0 0 14px;
    }
    .types {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
    }
    .type {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 4px;
      min-height: 72px;
      padding: 10px 6px;
      border-radius: 14px;
      border: 2px solid var(--nk-line);
      cursor: pointer;
      text-align: center;
      font-size: 0.9rem;
      line-height: 1.2;
      transition:
        border-color 150ms var(--nk-ease),
        background 150ms var(--nk-ease);
    }
    .type mat-icon {
      color: var(--nk-ink-soft);
    }
    .type.on {
      border-color: var(--nk-gold-text);
      background: color-mix(in srgb, var(--nk-marigold) 14%, transparent);
      font-weight: 700;
    }
    .type.on mat-icon {
      color: var(--nk-gold-text);
    }
    .type:focus-within {
      outline: 3px solid var(--nk-marigold);
      outline-offset: 2px;
    }
    .hint {
      margin: 8px 2px 14px;
      min-height: 1.3em;
    }
    .full {
      width: 100%;
    }
    .note {
      margin: 12px 0 0;
    }
  `,
})
export class FeedbackDialog {
  private readonly data = inject<FeedbackDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<FeedbackDialog>);
  private readonly feedback = inject(FeedbackService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  protected readonly types = FEEDBACK_TYPES;
  protected readonly info = FEEDBACK_TYPE_INFO;
  protected readonly min = FEEDBACK_MIN;
  protected readonly max = FEEDBACK_MAX;
  protected readonly type = signal<FeedbackType>(this.data.type ?? 'feedback');
  protected readonly busy = signal(false);
  protected readonly message = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.minLength(FEEDBACK_MIN), Validators.maxLength(FEEDBACK_MAX)],
  });
  private readonly value = toSignal(this.message.valueChanges, { initialValue: '' });
  protected readonly length = computed(() => this.value().length);
  protected readonly who = computed(() => {
    const u = this.auth.user();
    return u?.displayName || u?.email || 'your account';
  });

  protected async send(): Promise<void> {
    this.message.setValue(this.message.value.trim());
    if (this.message.invalid) {
      this.message.markAsTouched();
      return;
    }
    this.busy.set(true);
    try {
      await this.feedback.submit({ type: this.type(), message: this.message.value, context: this.data.context, coupleId: this.data.coupleId });
      this.toast.success(this.type() === 'bug' ? 'Thanks! Your bug report was sent.' : 'Thanks! Your message was sent.');
      this.ref.close(true);
    } catch (err) {
      this.toast.error(err, 'Couldn’t send it. Please try again.');
    } finally {
      this.busy.set(false);
    }
  }
}
