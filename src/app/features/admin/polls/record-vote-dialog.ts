import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { inFinalRound, Poll, PollName } from '../../../core/models/poll.model';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { VotesService } from '../../../core/services/votes.service';

export interface RecordVoteData {
  poll: Poll;
  names: readonly PollName[];
  /** Lower-cased display names of everyone who has already voted, for the duplicate warning. */
  existingVoters: string[];
}

/** Records the picks of a family member who can't sign in with Google (a "proxy" vote). */
@Component({
  selector: 'app-record-vote-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>Record a vote</h2>
    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content class="content">
        <p class="muted intro">
          For family members who can't sign in with Google. Their vote counts like any other and is marked
          “recorded by you” in the voter list.
        </p>

        <div class="form-grid">
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Voter's name</mat-label>
            <input matInput formControlName="voterName" maxlength="60" placeholder="e.g. Nani" />
            @if (duplicate()) {
              <mat-hint class="warn">Someone with this name has already voted on this poll.</mat-hint>
            }
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Relation or note (optional)</mat-label>
            <input matInput formControlName="note" maxlength="200" placeholder="e.g. Dexter's grandmother, by phone" />
          </mat-form-field>
        </div>

        <div class="picks-head">
          <h3>Their picks</h3>
          <span class="muted small" [class.warn]="picked().size > max">
            {{ picked().size }} selected · pick {{ min === max ? min : min + '–' + max }}
          </span>
        </div>
        @if (names().length > 8) {
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="search">
            <mat-label>Search names</mat-label>
            <mat-icon matPrefix>search</mat-icon>
            <input matInput [value]="search()" (input)="search.set($any($event.target).value)" />
          </mat-form-field>
        }
        <div class="names" role="group" aria-label="Names on the poll">
          @for (n of visible(); track n.id) {
            <mat-checkbox
              [checked]="picked().has(n.id)"
              [disabled]="!picked().has(n.id) && picked().size >= max"
              (change)="toggle(n.id)"
            >
              {{ n.name }}
            </mat-checkbox>
          } @empty {
            <p class="muted">No names match.</p>
          }
        </div>

        <mat-checkbox [formControl]="confirmed" class="confirm">
          They told me these choices themselves.
        </mat-checkbox>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancel</button>
        <button mat-flat-button type="submit" [disabled]="!canSave()">
          @if (busy()) {
            <mat-spinner diameter="18" />
          }
          Record vote
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .content {
      max-height: 78vh;
    }
    .intro {
      margin: 0 0 12px;
    }
    .form-grid {
      padding-top: 6px;
    }
    .picks-head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
      margin-top: 16px;
    }
    h3 {
      margin: 0;
    }
    .search {
      width: 100%;
      margin-top: 10px;
    }
    .names {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
      gap: 2px 8px;
      margin: 8px 0;
    }
    .confirm {
      margin-top: 8px;
    }
    .warn {
      color: #9a5b00;
    }
  `,
})
export class RecordVoteDialog {
  protected readonly data = inject<RecordVoteData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<RecordVoteDialog, boolean>);
  private readonly auth = inject(AuthService);
  private readonly votes = inject(VotesService);
  private readonly toast = inject(ToastService);

  protected readonly min = this.data.poll.minSelections;
  protected readonly max = this.data.poll.maxSelections;
  protected readonly busy = signal(false);
  protected readonly search = signal('');
  protected readonly picked = signal<ReadonlySet<string>>(new Set());

  protected readonly form = inject(NonNullableFormBuilder).group({
    voterName: ['', [Validators.required, Validators.maxLength(60)]],
    note: ['', Validators.maxLength(200)],
  });
  protected readonly confirmed = new FormControl(false, { nonNullable: true, validators: Validators.requiredTrue });

  private readonly formValid = toSignal(this.form.statusChanges, { initialValue: this.form.status });
  private readonly confirmedValue = toSignal(this.confirmed.valueChanges, { initialValue: false });
  private readonly voterName = toSignal(this.form.controls.voterName.valueChanges, { initialValue: '' });

  /** Active names; in the final round, only the shortlist. */
  protected readonly names = computed(() => {
    const p = this.data.poll;
    const short = inFinalRound(p) ? new Set(p.finalRound?.shortlist) : null;
    return [...this.data.names].filter((n) => n.isActive && (!short || short.has(n.id))).sort((a, b) => a.order - b.order);
  });
  protected readonly visible = computed(() => {
    const q = this.search().trim().toLowerCase();
    return q ? this.names().filter((n) => n.nameLower.includes(q)) : this.names();
  });
  protected readonly duplicate = computed(() => {
    const k = this.voterName().trim().toLowerCase();
    return !!k && this.data.existingVoters.includes(k);
  });
  protected readonly canSave = computed(
    () =>
      !this.busy() &&
      this.formValid() === 'VALID' &&
      this.confirmedValue() &&
      this.picked().size >= this.min &&
      this.picked().size <= this.max,
  );

  protected toggle(id: string): void {
    this.picked.update((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else if (next.size < this.max) next.add(id);
      return next;
    });
  }

  protected async save(): Promise<void> {
    const user = this.auth.user();
    if (!this.canSave() || !user) return;
    this.busy.set(true);
    try {
      const v = this.form.getRawValue();
      await this.votes.recordProxyVote(this.data.poll.id, user, {
        voterName: v.voterName,
        note: v.note,
        nameIds: [...this.picked()],
      });
      this.toast.success(`Vote recorded for ${v.voterName.trim()}`);
      this.ref.close(true);
    } catch (err) {
      this.toast.error(err);
    } finally {
      this.busy.set(false);
    }
  }
}
