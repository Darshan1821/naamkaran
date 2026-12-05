import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { PollDefaults, settingsFromDefaults } from '../../core/models/family-prefs.model';
import { effectiveStatus, Poll, pollSettingsOf, PollSettings, RevealStyle } from '../../core/models/poll.model';

/**
 * "Apply to your polls": after the family saves a Settings section, copy it to existing polls.
 * Planning is pure (what each poll would get, and what it had, for Undo); the dialog lets the
 * family untick polls.
 */
export interface ApplyRow<T> {
  poll: Poll;
  next: T;
  prev: T;
  /** Why only part of the section is copied ("Has 12 votes: voting rules kept"). */
  note: string;
}

/** JSON with sorted keys, so two settings objects compare by value. */
function stable(v: unknown): string {
  return JSON.stringify(v, (_, x: unknown) =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)))
      : x,
  );
}

const RULE_KEYS = [
  'minSelections',
  'maxSelections',
  'resultsVisibility',
  'resultsMode',
  'allowSuggestions',
  'maxSuggestionsPerUser',
  'requireMeaning',
  'allowVoteChange',
] as const satisfies readonly (keyof PollSettings)[];

function pick(s: PollSettings, rules: boolean): Record<string, unknown> {
  const out: Record<string, unknown> = { display: s.display };
  if (rules) for (const k of RULE_KEYS) out[k] = s[k];
  return out;
}

/** Polls still taking (or about to take) votes: drafts and open polls without a reveal. */
export function defaultsCandidates(polls: readonly Poll[]): Poll[] {
  return polls.filter((p) => p.revealStatus === 'none' && effectiveStatus(p) !== 'closed');
}

/**
 * New-poll defaults → existing polls. Closing dates, titles, texts and language are never touched.
 * Polls with votes keep their voting rules (changing "pick up to 3" mid-poll would be unfair) and
 * get only what guests see. Polls that wouldn't change are left out.
 */
export function planDefaults(polls: readonly Poll[], votes: ReadonlyMap<string, number>, d: PollDefaults): ApplyRow<PollSettings>[] {
  const rows: ApplyRow<PollSettings>[] = [];
  for (const poll of defaultsCandidates(polls)) {
    const prev = pollSettingsOf(poll);
    const full = settingsFromDefaults({ ...d, durationDays: 0 }, prev);
    const n = votes.get(poll.id) ?? 1; // unknown count: treat as voted (the safe side)
    const rulesOk = n === 0;
    const next: PollSettings = rulesOk ? full : { ...prev, display: { ...full.display } };
    if (stable(pick(next, true)) === stable(pick(prev, true))) continue;
    const rulesDiffer = stable(pick(full, true)) !== stable(pick(next, true));
    const note = rulesDiffer
      ? votes.has(poll.id)
        ? `Has ${n} ${n === 1 ? 'vote' : 'votes'}: voting rules kept, only what guests see changes`
        : 'Voting rules kept, only what guests see changes'
      : '';
    rows.push({ poll, next, prev, note });
  }
  return rows;
}

function normalShagun(r: RevealStyle): RevealStyle {
  return r.shagun ? r : { ...r, upiId: '', upiName: '' };
}

/**
 * Reveal look → existing polls. Before the reveal, the whole look is copied. Once the name is
 * revealed (or scheduled), only shagun and the blessings wall are, since the rest has played.
 */
export function planReveal(polls: readonly Poll[], r: RevealStyle): ApplyRow<RevealStyle>[] {
  const rows: ApplyRow<RevealStyle>[] = [];
  for (const poll of polls) {
    const prev = poll.revealStyle;
    const before = poll.revealStatus === 'none';
    const next = normalShagun(
      before ? { ...r } : { ...prev, shagun: r.shagun, upiId: r.upiId, upiName: r.upiName, blessings: r.blessings },
    );
    if (stable(next) === stable(normalShagun(prev))) continue;
    rows.push({ poll, next, prev, note: before ? '' : 'Name already revealed: only shagun and the blessings wall change' });
  }
  return rows;
}

export interface ApplyDialogData {
  title: string;
  intro: string;
  rows: readonly { id: string; title: string; status: string; note: string }[];
}

/** Lists the polls a saved setting could also go to; all ticked. Returns the chosen poll IDs. */
@Component({
  selector: 'app-apply-to-polls-dialog',
  imports: [MatDialogModule, MatButtonModule, MatCheckboxModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <mat-dialog-content>
      <p class="muted">{{ data.intro }}</p>
      <ul class="ap-list">
        @for (r of data.rows; track r.id) {
          <li>
            <mat-checkbox [checked]="chosen().has(r.id)" (change)="toggle(r.id, $event.checked)">
              <span class="ap-title">{{ r.title }}</span>
              <span class="muted small ap-meta">
                <span [class]="'status-chip ' + r.status">{{ r.status }}</span>
                @if (r.note) { {{ r.note }} }
              </span>
            </mat-checkbox>
          </li>
        }
      </ul>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" [mat-dialog-close]="undefined">Only new polls</button>
      <button mat-flat-button type="button" [disabled]="!chosen().size" (click)="done()">{{ applyLabel() }}</button>
    </mat-dialog-actions>
  `,
  styles: `
    .ap-list {
      list-style: none;
      margin: 8px 0 0;
      padding: 0;
      display: grid;
      gap: 6px;
    }
    .ap-title {
      display: block;
      font-weight: 600;
    }
    .ap-meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }
  `,
})
export class ApplyToPollsDialog {
  protected readonly data = inject<ApplyDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<ApplyToPollsDialog, string[]>);
  protected readonly chosen = signal(new Set(this.data.rows.map((r) => r.id)));
  protected readonly applyLabel = computed(() => {
    const n = this.chosen().size;
    return n === 1 ? 'Update 1 poll' : `Update ${n} polls`;
  });

  protected toggle(id: string, on: boolean): void {
    this.chosen.update((s) => {
      const next = new Set(s);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  protected done(): void {
    this.ref.close([...this.chosen()]);
  }
}
