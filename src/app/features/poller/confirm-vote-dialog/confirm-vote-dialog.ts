import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { TPipe } from '../../../core/i18n/t.pipe';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Relation, RELATION_LABELS, RELATIONS, relationShort } from '../../../core/models/relation.model';
import { VoterIdentity } from '../../../core/services/prefs-sync.service';

export interface ConfirmVoteData {
  names: string[];
  /** Changing an existing vote rather than voting for the first time. */
  updating?: boolean;
  /** The Google account name (fallback for the display name). */
  googleName: string;
  /** Saved "how the family sees you", if any. */
  identity?: VoterIdentity;
  /** The family lets voters change their picks later (default true). */
  canChangeLater?: boolean;
  /** The family shows a public "who voted" list on this poll: ask whether to appear in it. */
  askListed?: boolean;
}

/** false = cancelled; otherwise the identity to store on the vote (and the "who voted" choice, when asked). */
export type ConfirmVoteResult = false | { identity: VoterIdentity; listed?: boolean };

@Component({
  selector: 'app-confirm-vote-dialog',
  imports: [TPipe, MatDialogModule, MatButtonModule, MatCheckboxModule, MatIconModule, MatFormFieldModule, MatInputModule, MatSelectModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ (data.updating ? 'Update your vote?' : 'Ready to vote?') | t }}</h2>
    <mat-dialog-content>
      <p class="muted">{{ (data.updating ? (data.names.length === 1 ? 'Your new picks: {n} name' : 'Your new picks: {n} names') : (data.names.length === 1 ? 'You picked: {n} name' : 'You picked: {n} names')) | t: { n: data.names.length } }}</p>
      <ul class="picked">
        @for (n of data.names; track n; let i = $index) {
          <li class="name-display" animate.enter="enter-pop" [style.animation-delay.ms]="i * 70">
            <mat-icon class="icon-filled">favorite</mat-icon>{{ n }}
          </li>
        }
      </ul>

      <section class="who" aria-labelledby="who-h">
        <h3 id="who-h">{{ 'The parents will see this as' | t }}</h3>
        @if (editing()) {
          <div class="who-fields">
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>{{ 'Your name' | t }}</mat-label>
              <input matInput [formControl]="name" maxlength="60" autocomplete="name" />
              <mat-hint>{{ 'e.g. “Nani (Asha)”' | t }}</mat-hint>
            </mat-form-field>
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>{{ "You are the baby's… (optional)" | t }}</mat-label>
              <mat-select [formControl]="relation">
                <mat-option [value]="null">{{ 'Prefer not to say' | t }}</mat-option>
                @for (r of relations; track r) {
                  <mat-option [value]="r">{{ labels[r] | t }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          </div>
        } @else {
          <p class="who-line">
            <mat-icon aria-hidden="true">person</mat-icon>
            <strong>{{ name.value || data.googleName }}</strong>
            @if (relation.value) {
              <span class="tag">{{ short(relation.value) | t }}</span>
            }
            <button mat-button type="button" class="edit" (click)="editing.set(true)">{{ 'Edit' | t }}</button>
          </p>
        }
        @if (data.askListed) {
          <mat-checkbox class="listed" [formControl]="listed">
            {{ 'Show my name in the “who voted” list' | t }}
            <span class="listed-hint">{{ (relation.value ? 'Others see your name and relation, never your picks' : 'Others see your name, never your picks') | t }}</span>
          </mat-checkbox>
        }
      </section>

      @if (data.canChangeLater === false) {
        <p class="banner"><mat-icon>lock</mat-icon> {{ 'The parents have asked that votes stay as they are once submitted, so please check your picks.' | t }}</p>
      } @else {
        <p class="banner"><mat-icon>edit_note</mat-icon> {{ 'You can change your vote until the poll closes.' | t }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button (click)="ref.close(false)">{{ 'Go back' | t }}</button>
      <button mat-flat-button (click)="confirm()" cdkFocusInitial>
        <mat-icon>how_to_vote</mat-icon> {{ (data.updating ? 'Update my vote' : 'Submit my vote') | t }}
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
    .who {
      margin: 0 0 14px;
    }
    .who h3 {
      margin: 0 0 8px;
      font-family: var(--nk-font-body);
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--nk-ink-soft);
    }
    .who-fields {
      display: grid;
      gap: 12px;
    }
    .who-line {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      margin: 0;
    }
    .who-line mat-icon {
      color: var(--nk-ink-soft);
    }
    .edit {
      margin-left: auto;
    }
    .listed {
      display: block;
      margin-top: 10px;
    }
    .listed-hint {
      display: block;
      font-size: 0.8rem;
      color: var(--nk-ink-soft);
    }
  `,
})
export class ConfirmVoteDialog {
  protected readonly data = inject<ConfirmVoteData>(MAT_DIALOG_DATA);
  protected readonly ref = inject(MatDialogRef<ConfirmVoteDialog, ConfirmVoteResult>);
  protected readonly relations = RELATIONS;
  protected readonly labels = RELATION_LABELS;
  protected readonly short = relationShort;

  protected readonly name = new FormControl(this.data.identity?.displayName ?? this.data.googleName, {
    nonNullable: true,
    validators: Validators.maxLength(60),
  });
  protected readonly relation = new FormControl<Relation | null>(this.data.identity?.relation ?? null);
  /** First vote without a saved identity: ask right away. Otherwise a one-line summary with "Edit". */
  protected readonly listed = new FormControl(!!this.data.identity?.listed, { nonNullable: true });
  protected readonly editing = signal(!this.data.identity?.relation && !this.data.identity?.displayName);

  protected confirm(): void {
    const displayName = this.name.value.trim().slice(0, 60);
    const listed = this.data.askListed ? this.listed.value : undefined;
    // Remember the "who voted" choice once it has been asked; otherwise keep the saved one.
    const keepListed = listed ?? this.data.identity?.listed;
    this.ref.close({
      identity: {
        ...(displayName && displayName !== this.data.googleName ? { displayName } : {}),
        ...(this.relation.value ? { relation: this.relation.value } : {}),
        ...(keepListed ? { listed: true } : {}),
      },
      listed,
    });
  }
}
