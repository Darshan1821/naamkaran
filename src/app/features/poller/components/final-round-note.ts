import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { TPipe } from '../../../core/i18n/t.pipe';
import { inFinalRound } from '../../../core/models/poll.model';
import { PollerContext } from '../poller-context';

/** B2: "Final round" note on the poll page, with round 1's votes for the shortlist when results are shared. */
@Component({
  selector: 'app-final-round-note',
  imports: [TPipe, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (shown()) {
      <section class="frn nk-card" animate.enter="enter-up">
        <mat-icon class="frn-icon icon-filled" aria-hidden="true">flag</mat-icon>
        <div>
          <h2 class="frn-h">{{ 'Final round' | t }}</h2>
          <p>
            @if (ctx.isClosed()) {
              {{ "The final round on the family's shortlist has closed." | t }}
            } @else {
              {{ '{family} shortlisted {count} names. Everyone votes again, even if you voted in round 1.' | t: { family: ctx.coupleName(), count: count() } }}
            }
          </p>
          @if (favourites().length) {
            <p class="muted small frn-r1">
              {{ 'Round 1 votes:' | t }}
              @for (f of favourites(); track f.name; let last = $last) {
                <span class="name-display">{{ f.name }}</span> {{ f.votes }}@if (!last) { · }
              }
            </p>
          }
        </div>
      </section>
    }
  `,
  styles: `
    .frn {
      display: flex;
      gap: 12px;
      align-items: flex-start;
      border: 1px solid rgba(232, 163, 61, 0.45);
    }
    .frn-icon {
      color: var(--nk-marigold);
      margin-top: 2px;
    }
    .frn-h {
      margin: 0 0 4px;
      font-size: 1.15rem;
    }
    p {
      margin: 0;
    }
    .frn-r1 {
      margin-top: 6px;
    }
  `,
})
export class FinalRoundNote {
  protected readonly ctx = inject(PollerContext);

  protected readonly shown = computed(() => {
    const p = this.ctx.poll();
    return !!p && inFinalRound(p);
  });
  protected readonly count = computed(() => this.ctx.poll()?.finalRound?.shortlist.length ?? 0);
  /** Round 1 votes per shortlisted name, most first (only when the family shares results). */
  protected readonly favourites = computed(() => {
    const p = this.ctx.poll();
    if (!p?.finalRound || p.resultsVisibility === 'admin-only') return [];
    const byId = new Map((this.ctx.allNames() ?? []).map((n) => [n.id, n.name]));
    return Object.entries(p.finalRound.round1Tally)
      .map(([id, votes]) => ({ name: byId.get(id) ?? '', votes }))
      .filter((f) => f.name)
      .sort((a, b) => b.votes - a.votes);
  });
}
