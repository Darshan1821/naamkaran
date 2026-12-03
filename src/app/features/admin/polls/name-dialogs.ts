import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { GENDER_LABELS, NameGender, Poll, PollName, PollNameInput } from '../../../core/models/poll.model';
import { PollsService } from '../../../core/services/polls.service';
import { ToastService } from '../../../core/services/toast.service';
import { nameKey, tidyName } from '../../../core/utils/name-utils';
import { NamesEditor } from './names-editor';

export interface EditNameData {
  poll: Poll;
  name: PollName;
  existingKeys: string[];
}

@Component({
  selector: 'app-edit-name-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatProgressSpinnerModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>Edit name</h2>
    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content>
        <div class="form-grid">
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="span-all">
            <mat-label>Name</mat-label>
            <input matInput formControlName="name" maxlength="40" />
            @if (duplicate()) {
              <mat-hint class="warn">Another name on this poll is spelled the same.</mat-hint>
            }
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="span-all">
            <mat-label>Meaning</mat-label>
            <input matInput formControlName="meaning" />
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Origin</mat-label>
            <input matInput formControlName="origin" />
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Gender</mat-label>
            <mat-select formControlName="gender">
              @for (g of genders; track g) {
                <mat-option [value]="g">{{ labels[g] }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        </div>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancel</button>
        <button mat-flat-button type="submit" [disabled]="busy() || form.invalid">
          @if (busy()) {
            <mat-spinner diameter="18" />
          }
          Save
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .warn {
      color: #9a5b00;
    }
  `,
})
export class EditNameDialog {
  protected readonly data = inject<EditNameData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<EditNameDialog, boolean>);
  private readonly polls = inject(PollsService);
  private readonly toast = inject(ToastService);
  protected readonly genders: NameGender[] = ['boy', 'girl', 'unisex'];
  protected readonly labels = GENDER_LABELS;
  protected readonly busy = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: [this.data.name.name, [Validators.required, Validators.maxLength(40)]],
    meaning: [this.data.name.meaning ?? ''],
    origin: [this.data.name.origin ?? ''],
    gender: [this.data.name.gender],
  });

  protected duplicate(): boolean {
    const k = nameKey(this.form.controls.name.value);
    return k !== this.data.name.nameLower && this.data.existingKeys.includes(k);
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) return;
    this.busy.set(true);
    try {
      const v = this.form.getRawValue();
      await this.polls.updateName(this.data.poll.id, this.data.name.id, { ...v, name: tidyName(v.name) }, this.data.poll.syllables);
      this.toast.success('Name updated');
      this.ref.close(true);
    } catch (err) {
      this.toast.error(err);
    } finally {
      this.busy.set(false);
    }
  }
}

export interface AddNamesData {
  poll: Poll;
  existingKeys: string[];
}

@Component({
  selector: 'app-add-names-dialog',
  imports: [MatDialogModule, MatButtonModule, MatProgressSpinnerModule, NamesEditor],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>Add names</h2>
    <mat-dialog-content>
      <app-names-editor [(names)]="names" [syllables]="data.poll.syllables" [existingKeys]="data.existingKeys" [defaultGender]="gender" />
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancel</button>
      <button mat-flat-button (click)="save()" [disabled]="busy() || !names().length">
        @if (busy()) {
          <mat-spinner diameter="18" />
        }
        Add {{ names().length }} {{ names().length === 1 ? 'name' : 'names' }}
      </button>
    </mat-dialog-actions>
  `,
})
export class AddNamesDialog {
  protected readonly data = inject<AddNamesData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<AddNamesDialog, boolean>);
  private readonly polls = inject(PollsService);
  private readonly toast = inject(ToastService);
  protected readonly names = signal<PollNameInput[]>([]);
  protected readonly busy = signal(false);
  protected readonly gender: NameGender =
    this.data.poll.babySex === 'male' ? 'boy' : this.data.poll.babySex === 'female' ? 'girl' : 'unisex';

  protected async save(): Promise<void> {
    this.busy.set(true);
    try {
      await this.polls.addNames(this.data.poll.id, this.names(), this.data.poll.syllables);
      this.toast.success(`${this.names().length} added — pollers see them right away`);
      this.ref.close(true);
    } catch (err) {
      this.toast.error(err);
    } finally {
      this.busy.set(false);
    }
  }
}
