import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, computed, inject, input, model, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTabsModule } from '@angular/material/tabs';
import { MatTooltipModule } from '@angular/material/tooltip';
import { startsWithSyllable } from '../../../core/data/jyotish.data';
import { GENDER_LABELS, NameGender, PollNameInput } from '../../../core/models/poll.model';
import { ToastService } from '../../../core/services/toast.service';
import { nameKey, parseBulkNames, tidyName } from '../../../core/utils/name-utils';

/** Name list builder for the create-poll stepper: single add, bulk paste, drag reorder, duplicate warnings. */
@Component({
  selector: 'app-names-editor',
  imports: [
    ReactiveFormsModule,
    DragDropModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatTabsModule,
    MatTooltipModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './names-editor.html',
  styleUrl: './names-editor.scss',
})
export class NamesEditor {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly toast = inject(ToastService);

  readonly names = model.required<PollNameInput[]>();
  readonly syllables = input<readonly string[]>([]);
  /** Lower-cased names that already exist (e.g. on the poll) — used for duplicate warnings. */
  readonly existingKeys = input<readonly string[]>([]);
  readonly defaultGender = input<NameGender>('unisex');

  protected readonly genderLabels = GENDER_LABELS;
  protected readonly genders: NameGender[] = ['boy', 'girl', 'unisex'];
  protected readonly bulkText = signal('');
  protected readonly bulkGender = signal<NameGender | null>(null);

  protected readonly single = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(40)]],
    meaning: [''],
    origin: [''],
    gender: ['unisex' as NameGender],
  });

  protected readonly duplicateKeys = computed(() => {
    const seen = new Map<string, number>();
    for (const k of this.existingKeys()) seen.set(k, (seen.get(k) ?? 0) + 1);
    for (const n of this.names()) seen.set(nameKey(n.name), (seen.get(nameKey(n.name)) ?? 0) + 1);
    return new Set([...seen.entries()].filter(([, c]) => c > 1).map(([k]) => k));
  });

  protected readonly bulkPreview = computed(() => parseBulkNames(this.bulkText(), this.bulkGender() ?? this.defaultGender()));

  protected matches(name: string): boolean {
    return startsWithSyllable(name, this.syllables());
  }

  protected isDuplicate(name: string): boolean {
    return this.duplicateKeys().has(nameKey(name));
  }

  protected addSingle(): void {
    this.single.markAllAsTouched();
    if (this.single.invalid) return;
    const v = this.single.getRawValue();
    const name = tidyName(v.name);
    if (this.isKnown(name)) this.toast.info(`“${name}” is already on the list (added anyway — remove it if it was a mistake).`);
    this.names.update((list) => [...list, { name, meaning: v.meaning.trim(), origin: v.origin.trim(), gender: v.gender }]);
    this.single.reset({ name: '', meaning: '', origin: '', gender: v.gender });
  }

  protected addBulk(): void {
    const parsed = this.bulkPreview();
    if (!parsed.length) return;
    const known = new Set([...this.existingKeys(), ...this.names().map((n) => nameKey(n.name))]);
    const fresh = parsed.filter((n) => {
      const k = nameKey(n.name);
      if (known.has(k)) return false;
      known.add(k);
      return true;
    });
    const skipped = parsed.length - fresh.length;
    this.names.update((list) => [...list, ...fresh]);
    this.bulkText.set('');
    this.toast.success(`Added ${fresh.length} ${fresh.length === 1 ? 'name' : 'names'}${skipped ? ` · skipped ${skipped} duplicate(s)` : ''}`);
  }

  protected remove(i: number): void {
    this.names.update((list) => list.filter((_, idx) => idx !== i));
  }

  protected setGender(i: number, gender: NameGender): void {
    this.names.update((list) => list.map((n, idx) => (idx === i ? { ...n, gender } : n)));
  }

  protected drop(e: CdkDragDrop<PollNameInput[]>): void {
    const list = [...this.names()];
    moveItemInArray(list, e.previousIndex, e.currentIndex);
    this.names.set(list);
  }

  private isKnown(name: string): boolean {
    const k = nameKey(name);
    return this.existingKeys().includes(k) || this.names().some((n) => nameKey(n.name) === k);
  }
}
