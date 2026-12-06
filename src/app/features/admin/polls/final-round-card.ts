import { ChangeDetectionStrategy, Component, computed, inject, Injector, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { effectiveStatus, Poll, PollName, Vote } from '../../../core/models/poll.model';
import { openAdminDialog } from '../admin-store';
import { FinalRoundData, FinalRoundDialog } from './final-round-dialog';

/** B2 (Results tab): offer a final round once round 1 has closed, or finish an interrupted start. */
@Component({
  selector: 'app-final-round-card',
  imports: [MatButtonModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (state(); as s) {
      <section class="nk-card fr" [class.resume]="s === 'resume'" aria-labelledby="fr-h">
        <mat-icon class="fr-icon" aria-hidden="true">{{ s === 'resume' ? 'warning' : 'flag' }}</mat-icon>
        <div class="fr-body">
          @if (s === 'offer') {
            <h2 id="fr-h">Still deciding? Run a final round</h2>
            <p class="muted small">
              Shortlist 2–5 favourites and let everyone vote again on the same link. Round 1 results stay here for you.
            </p>
          } @else {
            <h2 id="fr-h">The final round didn't finish starting</h2>
            <p class="muted small">Voting is closed until it does. This usually means the connection dropped; it's safe to run again.</p>
          }
        </div>
        @if (canEdit()) {
          <button mat-flat-button type="button" (click)="open()">{{ s === 'resume' ? 'Finish starting' : 'Start a final round' }}</button>
        }
      </section>
    }
  `,
  styles: `
    .fr {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 14px;
    }
    .fr-icon {
      color: var(--nk-marigold);
    }
    .resume .fr-icon {
      color: var(--nk-rose-deep);
    }
    .fr-body {
      flex: 1 1 260px;
    }
    .fr h2 {
      margin: 0 0 2px;
      font-size: 1.1rem;
    }
    .fr p {
      margin: 0;
    }
  `,
})
export class FinalRoundCard {
  readonly poll = input.required<Poll>();
  readonly names = input.required<readonly PollName[]>();
  readonly votes = input.required<readonly Vote[]>();
  readonly canEdit = input(false);

  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);

  protected readonly state = computed<'offer' | 'resume' | null>(() => {
    const p = this.poll();
    if (p.finalRound) return p.finalRound.started ? null : 'resume';
    const activeNames = this.names().filter((n) => n.isActive).length;
    return effectiveStatus(p) === 'closed' && p.revealStatus === 'none' && this.votes().length > 0 && activeNames >= 2 ? 'offer' : null;
  });

  protected open(): void {
    openAdminDialog<FinalRoundDialog, FinalRoundData, boolean>(this.dialog, this.injector, FinalRoundDialog, {
      data: { poll: this.poll(), names: this.names(), votes: this.votes() },
      width: '640px',
    });
  }
}
