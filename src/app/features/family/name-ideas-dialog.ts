import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { matchingSyllable } from '../../core/data/jyotish.data';
import { BabySex } from '../../core/models/baby.model';
import { LibraryName } from '../../core/models/family.model';
import { GENDER_LABELS, NameGender, Poll } from '../../core/models/poll.model';
import { NameLibraryService } from '../../core/services/name-library.service';
import { PollsService } from '../../core/services/polls.service';
import { ToastService } from '../../core/services/toast.service';
import { nameKey } from '../../core/utils/name-utils';

export interface NameIdeasData {
  syllables: readonly string[];
  sex: BabySex;
  /** Polls the names can be added to (empty = browse only). */
  polls: readonly Poll[];
  /** Lower-cased names already on the target poll. */
  existingKeys?: readonly string[];
}

const MAX_RESULTS = 200;

/** Browse the name library, filtered by the baby's syllables, and add names to a poll in one tap. */
@Component({
  selector: 'app-name-ideas-dialog',
  imports: [
    MatDialogModule,
    MatButtonModule,
    MatChipsModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatTooltipModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>Name ideas</h2>
    <mat-dialog-content>
      <div class="filters">
        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="search">
          <mat-label>Search names or meanings</mat-label>
          <mat-icon matPrefix>search</mat-icon>
          <input matInput [value]="query()" (input)="query.set($any($event.target).value)" />
        </mat-form-field>
        @if (data.polls.length > 1) {
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="target">
            <mat-label>Add to poll</mat-label>
            <mat-select [value]="targetId()" (valueChange)="targetId.set($event)">
              @for (p of data.polls; track p.id) {
                <mat-option [value]="p.id">{{ p.title }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        }
      </div>
      <div class="filters">
        <mat-chip-listbox multiple aria-label="Gender" [value]="genders()" (change)="genders.set($event.value)">
          <mat-chip-option value="boy">Boy</mat-chip-option>
          <mat-chip-option value="girl">Girl</mat-chip-option>
          <mat-chip-option value="unisex">Unisex</mat-chip-option>
        </mat-chip-listbox>
        @if (data.syllables.length) {
          <mat-slide-toggle [checked]="onlyMatching()" (change)="onlyMatching.set($event.checked)">
            Only {{ data.syllables.join(' · ') }}
          </mat-slide-toggle>
        }
      </div>

      @if (error()) {
        <p class="err" role="alert">Couldn't load the name library. Check your connection and try again.</p>
      } @else if (all() === null) {
        <p class="muted">Loading names…</p>
      } @else if (!results().length) {
        <p class="muted">
          No names match.
          @if (onlyMatching()) { Try turning off the syllable filter — families often adapt names. }
        </p>
      } @else {
        <p class="muted small">{{ total() }} {{ total() === 1 ? 'name' : 'names' }}{{ total() > results().length ? ' (showing ' + results().length + ')' : '' }}</p>
        <ul class="list">
          @for (r of results(); track r.n.name) {
            <li>
              <div class="main">
                <span class="name-display nm">{{ r.n.name }}</span>
                <span [class]="'tag tag-' + r.n.gender">{{ genderLabels[r.n.gender] }}</span>
                @if (r.syllable) {
                  <span class="tag tag-match">✓ {{ r.syllable }}</span>
                }
                <div class="muted small">{{ r.n.meaning }} · {{ r.n.origin }}</div>
              </div>
              <button mat-icon-button (click)="speak(r.n.name)" matTooltip="Hear it" [attr.aria-label]="'Pronounce ' + r.n.name">
                <mat-icon>volume_up</mat-icon>
              </button>
              @if (target()) {
                @if (added().has(key(r.n.name))) {
                  <span class="tag tag-match"><mat-icon>check</mat-icon>On poll</span>
                } @else {
                  <button mat-stroked-button (click)="add(r.n)" [disabled]="busy()"><mat-icon>add</mat-icon> Add</button>
                }
              }
            </li>
          }
        </ul>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      @if (!target()) {
        <span class="muted small hint">Create a poll to add names straight from here.</span>
      }
      <button mat-button mat-dialog-close>Close</button>
    </mat-dialog-actions>
  `,
  styles: `
    .filters {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      align-items: center;
      margin-bottom: 12px;
    }
    .search {
      flex: 1 1 240px;
    }
    .target {
      flex: 0 1 240px;
    }
    .list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    li {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 10px;
      border: 1px solid var(--nk-line);
      border-radius: var(--nk-radius-sm);
    }
    .main {
      flex: 1;
      min-width: 0;
    }
    .nm {
      margin-right: 8px;
    }
    .err {
      color: var(--mat-sys-error);
    }
    .hint {
      margin-right: auto;
    }
  `,
})
export class NameIdeasDialog {
  protected readonly data = inject<NameIdeasData>(MAT_DIALOG_DATA);
  private readonly library = inject(NameLibraryService);
  private readonly polls = inject(PollsService);
  private readonly toast = inject(ToastService);
  protected readonly genderLabels = GENDER_LABELS;
  protected readonly key = nameKey;

  protected readonly all = signal<LibraryName[] | null>(null);
  protected readonly error = signal(false);
  protected readonly busy = signal(false);
  protected readonly query = signal('');
  protected readonly onlyMatching = signal(this.data.syllables.length > 0);
  protected readonly genders = signal<NameGender[]>(
    this.data.sex === 'male' ? ['boy', 'unisex'] : this.data.sex === 'female' ? ['girl', 'unisex'] : ['boy', 'girl', 'unisex'],
  );
  protected readonly targetId = signal<string | null>(this.data.polls[0]?.id ?? null);
  protected readonly target = computed(() => this.data.polls.find((p) => p.id === this.targetId()) ?? null);
  protected readonly added = signal<ReadonlySet<string>>(new Set(this.data.existingKeys ?? []));

  private readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const genders = new Set(this.genders());
    const syllables = this.target()?.syllables ?? this.data.syllables;
    return (this.all() ?? [])
      .map((n) => ({ n, syllable: matchingSyllable(n.name, syllables) }))
      .filter(
        (r) =>
          (!genders.size || genders.has(r.n.gender)) &&
          (!this.onlyMatching() || r.syllable) &&
          (!q || r.n.name.toLowerCase().includes(q) || r.n.meaning.toLowerCase().includes(q)),
      );
  });
  protected readonly total = computed(() => this.filtered().length);
  protected readonly results = computed(() => this.filtered().slice(0, MAX_RESULTS));

  constructor() {
    this.library.load().then(
      (names) => this.all.set(names),
      () => this.error.set(true),
    );
  }

  protected async add(n: LibraryName): Promise<void> {
    const poll = this.target();
    if (!poll) return;
    this.busy.set(true);
    try {
      await this.polls.addNames(poll.id, [{ name: n.name, meaning: n.meaning, origin: n.origin, gender: n.gender }], poll.syllables);
      this.added.update((s) => new Set([...s, nameKey(n.name)]));
      this.toast.success(`${n.name} added to “${poll.title}”`);
    } catch (err) {
      this.toast.error(err);
    } finally {
      this.busy.set(false);
    }
  }

  /** Pronunciation via the browser's built-in speech synthesis (free, offline-capable). */
  protected speak(name: string): void {
    if (typeof speechSynthesis === 'undefined') {
      this.toast.info('Your browser can’t read names aloud.');
      return;
    }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(name);
    const voice = speechSynthesis.getVoices().find((v) => v.lang === 'hi-IN') ?? speechSynthesis.getVoices().find((v) => v.lang === 'en-IN');
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? 'en-IN';
    u.rate = 0.85;
    speechSynthesis.speak(u);
  }
}
