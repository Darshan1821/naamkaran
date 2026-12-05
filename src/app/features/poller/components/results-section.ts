import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TPipe } from '../../../core/i18n/t.pipe';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { Leaderboard } from '../../../shared/components/leaderboard/leaderboard';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';
import { PollerContext } from '../poller-context';

/** Live results for pollers, following the poll's resultsVisibility. */
@Component({
  selector: 'app-results-section',
  imports: [TPipe, Leaderboard, Skeleton, MatIconModule, MatButtonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="results nk-card" aria-labelledby="results-h">
      <div class="row">
        <h2 id="results-h">{{ (ctx.isClosed() ? 'Final results' : 'Live results') | t }}</h2>
        @if (!ctx.isClosed() && ctx.resultsVisible()) {
          <span class="live-dot" aria-hidden="true"></span><span class="muted small">{{ 'updating live' | t }}</span>
        }
      </div>

      @switch (state()) {
        @case ('private') {
          <p class="muted msg"><mat-icon>visibility_off</mat-icon> {{ 'The parents are keeping results private 🤫' | t }}</p>
        }
        @case ('after-close') {
          <p class="muted msg"><mat-icon>schedule</mat-icon> {{ 'Results will be shared when the poll closes.' | t }}</p>
        }
        @case ('vote-first') {
          <p class="muted msg"><mat-icon>how_to_vote</mat-icon> {{ 'Cast your vote to see how the family is voting.' | t }}</p>
          <a mat-flat-button [routerLink]="['/p', ctx.pollId()]">{{ 'Go to the ballot' | t }}</a>
        }
        @case ('loading') {
          <app-skeleton variant="rows" [count]="4" />
        }
        @case ('error') {
          <p class="muted msg"><mat-icon>cloud_off</mat-icon> {{ "Results aren't available right now. Please try again later." | t }}</p>
        }
        @case ('ready') {
          <app-leaderboard
            [names]="ctx.names()"
            [ballots]="ctx.ballots() ?? []"
            [myPicks]="ctx.myPicks()"
            [mode]="ctx.poll()?.resultsMode ?? 'full'"
            [showVoterCount]="ctx.poll()?.display?.showVoterCount ?? true"
          />
        }
      }
    </section>
  `,
  styles: `
    h2 {
      margin: 0;
    }
    .row {
      margin-bottom: 12px;
    }
    .msg {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .live-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #3fa774;
      box-shadow: 0 0 0 0 rgba(63, 167, 116, 0.6);
      animation: pulse 1.8s infinite;
    }
    @keyframes pulse {
      70% {
        box-shadow: 0 0 0 10px rgba(63, 167, 116, 0);
      }
      100% {
        box-shadow: 0 0 0 0 rgba(63, 167, 116, 0);
      }
    }
  `,
})
export class ResultsSection {
  protected readonly ctx = inject(PollerContext);

  protected readonly state = computed(() => {
    const p = this.ctx.poll();
    if (!p) return 'loading';
    if (p.resultsVisibility === 'admin-only') return 'private';
    if (!this.ctx.resultsVisible()) return p.resultsVisibility === 'after-close' ? 'after-close' : 'vote-first';
    const b = this.ctx.ballots();
    if (b === undefined || this.ctx.allNames() === undefined) return 'loading';
    if (b === null) return 'error';
    return 'ready';
  });
}
