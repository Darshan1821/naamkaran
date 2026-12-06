import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Poll, PollName, SHORTLIST_MAX, SHORTLIST_MIN, Vote } from '../../../core/models/poll.model';
import { RoundsService } from '../../../core/services/rounds.service';
import { ToastService } from '../../../core/services/toast.service';
import { computeTally } from '../../../core/utils/tally';

export interface FinalRoundData {
  poll: Poll;
  names: readonly PollName[];
  /** Round 1 votes (the poll's votes before the final round). */
  votes: readonly Vote[];
}

const DAY = 24 * 60 * 60 * 1000;

/** B2: pick the shortlist, picks per voter and closing time, then start the final round. */
@Component({
  selector: 'app-final-round-dialog',
  imports: [MatDialogModule, MatButtonModule, MatButtonToggleModule, MatCheckboxModule, MatIconModule, MatProgressSpinnerModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ resuming ? 'Finish starting the final round' : 'Start a final round' }}</h2>
    <mat-dialog-content class="content">
      <p class="muted intro">
        Voters choose again from your shortlist, on the same link. Everyone votes afresh, including people who voted
        in round 1. Round 1 results stay with you under Results → Round 1. Suggestions are turned off for the final
        round, and you can only run one.
      </p>

      <div class="head">
        <h3>Shortlist</h3>
        <span class="muted small" [class.warn]="!sizeOk()">{{ picked().size }} picked · choose {{ minShort }}–{{ maxShort }}</span>
      </div>
      <div class="names" role="group" aria-label="Names for the final round">
        @for (r of rows(); track r.name.id) {
          <mat-checkbox [checked]="picked().has(r.name.id)" [disabled]="!picked().has(r.name.id) && picked().size >= maxShort" (change)="toggle(r.name.id)">
            <span class="name-display">{{ r.name.name }}</span>
            <span class="muted small"> · {{ r.votes }} {{ r.votes === 1 ? 'vote' : 'votes' }}</span>
          </mat-checkbox>
        }
      </div>

      <h3>Picks per voter</h3>
      <mat-button-toggle-group [value]="maxPicks()" (change)="picks.set($event.value)" aria-label="Picks per voter">
        @for (n of pickOptions(); track n) {
          <mat-button-toggle [value]="n">{{ n === 1 ? 'Just 1' : 'Up to ' + n }}</mat-button-toggle>
        }
      </mat-button-toggle-group>

      <h3>Voting closes</h3>
      <mat-button-toggle-group [value]="days()" (change)="days.set($event.value)" aria-label="Voting closes">
        @for (d of dayOptions; track d) {
          <mat-button-toggle [value]="d">{{ d ? 'In ' + d + ' days' : 'When I close it' }}</mat-button-toggle>
        }
      </mat-button-toggle-group>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close [disabled]="busy()">Cancel</button>
      <button mat-flat-button type="button" (click)="start()" [disabled]="!sizeOk() || busy()">
        @if (busy()) {
          <mat-spinner diameter="18" />
        } @else {
          <mat-icon>flag</mat-icon>
        }
        Start final round
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .content {
      max-height: 78vh;
    }
    .intro {
      margin: 0 0 8px;
    }
    h3 {
      margin: 16px 0 6px;
    }
    .head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
    }
    .names {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
      gap: 2px 8px;
    }
    mat-button-toggle-group {
      flex-wrap: wrap;
    }
    .warn {
      color: #9a5b00;
    }
  `,
})
export class FinalRoundDialog {
  private readonly data = inject<FinalRoundData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<FinalRoundDialog, boolean>);
  private readonly rounds = inject(RoundsService);
  private readonly toast = inject(ToastService);

  protected readonly minShort = SHORTLIST_MIN;
  protected readonly maxShort = SHORTLIST_MAX;
  protected readonly dayOptions = [3, 7, 14, 0];
  /** A start that was interrupted: round 1 is partly moved, so its tally comes from the saved summary. */
  protected readonly resuming = !!this.data.poll.finalRound;

  /** Active names, most round 1 votes first. */
  protected readonly rows = computed(() => {
    const tally = computeTally(this.data.names, this.data.votes);
    const saved = this.data.poll.finalRound?.round1Tally ?? {};
    return this.resuming ? tally.rows.map((r) => ({ ...r, votes: saved[r.name.id] ?? r.votes })) : tally.rows;
  });
  protected readonly picked = signal<ReadonlySet<string>>(
    new Set(this.data.poll.finalRound?.shortlist ?? this.rows().filter((r) => r.votes > 0).slice(0, 3).map((r) => r.name.id)),
  );
  protected readonly sizeOk = computed(() => this.picked().size >= SHORTLIST_MIN && this.picked().size <= SHORTLIST_MAX);
  /** 1 up to one fewer than the shortlist (picking every name says nothing). */
  protected readonly pickOptions = computed(() => Array.from({ length: Math.max(1, Math.min(3, this.picked().size - 1)) }, (_, i) => i + 1));
  protected readonly picks = signal(1);
  protected readonly maxPicks = computed(() => Math.min(this.picks(), this.pickOptions().length));
  protected readonly days = signal(3);
  protected readonly busy = signal(false);

  protected toggle(id: string): void {
    this.picked.update((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else if (next.size < SHORTLIST_MAX) next.add(id);
      return next;
    });
  }

  protected async start(): Promise<void> {
    if (!this.sizeOk() || this.busy()) return;
    this.busy.set(true);
    this.ref.disableClose = true;
    try {
      const shortlist = this.rows().map((r) => r.name.id).filter((id) => this.picked().has(id));
      await this.rounds.startFinalRound(
        this.data.poll,
        { shortlist, maxSelections: this.maxPicks(), closesAt: this.days() ? new Date(Date.now() + this.days() * DAY) : null },
        this.data.votes,
      );
      this.toast.success('The final round is open. Share the same link again.');
      this.ref.close(true);
    } catch (err) {
      this.toast.error(err);
    } finally {
      this.busy.set(false);
      this.ref.disableClose = false;
    }
  }
}
