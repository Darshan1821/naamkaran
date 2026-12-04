import { COMMA, ENTER } from '@angular/cdk/keycodes';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatChipInputEvent, MatChipsModule } from '@angular/material/chips';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatTimepickerModule } from '@angular/material/timepicker';
import {
  getNakshatrasForRashi,
  getPadasFor,
  getSyllables,
  NakshatraKey,
  Pada,
  RASHIS,
  RashiKey,
  uniqueSyllables,
} from '../../../core/data/jyotish.data';
import { Baby, BabyInput, BabySex, BabyStatus } from '../../../core/models/baby.model';
import { Couple } from '../../../core/models/couple.model';
import { BabiesService } from '../../../core/services/babies.service';
import { ToastService } from '../../../core/services/toast.service';
import { endOfToday, fromHHmm, toHHmm } from '../../../core/utils/date-utils';
import { ConfirmService } from '../../../shared/components/confirm-dialog/confirm-dialog';

export interface BabyDialogData {
  couple: Couple;
  baby: Baby | null;
  /** Read-only preview: everything works except saving. */
  preview?: boolean;
}

function sameList(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((x, i) => x.toLowerCase() === b[i]?.toLowerCase());
}

@Component({
  selector: 'app-baby-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatChipsModule,
    MatDatepickerModule,
    MatTimepickerModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './baby-dialog.html',
  styleUrl: './baby-dialog.scss',
})
export class BabyDialog {
  protected readonly data = inject<BabyDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<BabyDialog, string>);
  private readonly babies = inject(BabiesService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly rashis = RASHIS;
  protected readonly maxDob = endOfToday();
  protected readonly separators = [ENTER, COMMA] as const;
  protected readonly busy = signal(false);

  private readonly b = this.data.baby;

  protected readonly form = new FormGroup({
    nickname: new FormControl(this.b?.nickname ?? '', { nonNullable: true }),
    sex: new FormControl<BabySex>(this.b?.sex ?? 'unspecified', { nonNullable: true, validators: Validators.required }),
    dob: new FormControl<Date | null>(this.b?.dob ?? null, Validators.required),
    tob: new FormControl<Date | null>(fromHHmm(this.b?.tob), Validators.required),
    placeOfBirth: new FormControl(this.b?.placeOfBirth ?? '', { nonNullable: true }),
    rashi: new FormControl<RashiKey | null>(this.b?.rashi ?? null, Validators.required),
    nakshatra: new FormControl<NakshatraKey | null>(this.b?.nakshatra ?? null, Validators.required),
    pada: new FormControl<Pada | null>(this.b?.pada ?? null),
    finalName: new FormControl(this.b?.finalName ?? '', { nonNullable: true }),
    status: new FormControl<BabyStatus>(this.b?.status ?? 'naming', { nonNullable: true }),
  });

  private readonly rashi = toSignal(this.form.controls.rashi.valueChanges, { initialValue: this.form.controls.rashi.value });
  private readonly nakshatra = toSignal(this.form.controls.nakshatra.valueChanges, {
    initialValue: this.form.controls.nakshatra.value,
  });
  private readonly pada = toSignal(this.form.controls.pada.valueChanges, { initialValue: this.form.controls.pada.value });

  protected readonly nakshatras = computed(() => getNakshatrasForRashi(this.rashi()));
  protected readonly padas = computed(() => getPadasFor(this.rashi(), this.nakshatra()));
  protected readonly computedSyllables = computed(() => getSyllables(this.rashi(), this.nakshatra(), this.pada()));

  /** Whether the admin has edited the chips (then they stop following the computed list). */
  private readonly customized = signal(!!this.b && !sameList(this.b.finalSyllables, this.b.computedSyllables));
  protected readonly finalSyllables = signal<string[]>(this.b?.finalSyllables ?? []);
  protected readonly isCustom = computed(() => !sameList(this.finalSyllables(), this.computedSyllables()));

  constructor() {
    // Changing the rashi resets nakshatra/pada when they're no longer valid.
    effect(() => {
      const list = this.nakshatras();
      const nak = untracked(() => this.form.controls.nakshatra.value);
      if (nak && !list.some((n) => n.key === nak)) this.form.controls.nakshatra.setValue(null);
    });
    effect(() => {
      const valid = this.padas();
      const pada = untracked(() => this.form.controls.pada.value);
      if (pada && !valid.includes(pada)) this.form.controls.pada.setValue(null);
    });
    // Chips follow the computed syllables until customised.
    effect(() => {
      const computedList = this.computedSyllables();
      if (!untracked(() => this.customized())) this.finalSyllables.set(computedList);
    });
  }

  protected addSyllable(e: MatChipInputEvent): void {
    const value = e.value.trim();
    if (value) {
      this.finalSyllables.update((list) => uniqueSyllables([...list, ...value.split(/[\s,/]+/)]));
      this.customized.set(true);
    }
    e.chipInput.clear();
  }

  protected removeSyllable(s: string): void {
    this.finalSyllables.update((list) => list.filter((x) => x !== s));
    this.customized.set(true);
  }

  protected resetSyllables(): void {
    this.customized.set(false);
    this.finalSyllables.set(this.computedSyllables());
  }

  protected async save(): Promise<void> {
    if (this.data.preview) return;
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy()) return;
    const v = this.form.getRawValue();
    if (!v.dob || !v.tob || !v.rashi || !v.nakshatra) return;
    const input: BabyInput = {
      nickname: v.nickname,
      sex: v.sex,
      dob: v.dob,
      tob: toHHmm(v.tob),
      placeOfBirth: v.placeOfBirth,
      rashi: v.rashi,
      nakshatra: v.nakshatra,
      pada: v.pada,
      computedSyllables: this.computedSyllables(),
      finalSyllables: this.finalSyllables(),
      finalName: v.finalName,
      status: v.status,
    };

    this.busy.set(true);
    try {
      if (!this.b) {
        const id = await this.babies.create(this.data.couple.id, input);
        this.toast.success('Baby added');
        this.ref.close(id);
        return;
      }
      let sync = false;
      const publicChanged =
        input.sex !== this.b.sex ||
        input.dob.getTime() !== this.b.dob.getTime() ||
        input.rashi !== this.b.rashi ||
        input.nakshatra !== this.b.nakshatra ||
        input.nickname !== (this.b.nickname ?? '') ||
        !sameList(input.finalSyllables, this.b.finalSyllables);
      if (publicChanged) {
        const count = await this.babies.linkedPollCount(this.data.couple.id, this.b.id);
        if (count > 0) {
          sync = await this.confirm.confirm({
            title: 'Update linked polls?',
            message: `Update the ${count} linked ${count === 1 ? 'poll' : 'polls'} too? Pollers will see the new nickname, rashi, nakshatra and starting syllables.`,
            confirmText: 'Update polls',
            cancelText: 'Only the baby',
            icon: 'sync',
          });
        }
      }
      await this.babies.update(this.data.couple, this.b.id, input, sync);
      this.toast.success(sync ? 'Baby and linked polls updated' : 'Baby updated');
      this.ref.close(this.b.id);
    } catch (err) {
      this.toast.error(err);
    } finally {
      this.busy.set(false);
    }
  }
}
