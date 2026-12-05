import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { NativePipe } from '../../../core/i18n/native.pipe';
import { TPipe } from '../../../core/i18n/t.pipe';
import { MatIconModule } from '@angular/material/icon';
import { Ballot, PollName, ResultsMode } from '../../../core/models/poll.model';
import { computeTally, medal } from '../../../core/utils/tally';

const ROW_H = 76;

/**
 * Voter-facing animated leaderboard. Rows are positioned by rank with CSS transforms, so when
 * ranks change the rows glide to their new places (FLIP-style) and bars grow smoothly.
 * Shows counts only — never voter identities.
 */
@Component({
  selector: 'app-leaderboard',
  imports: [TPipe, NativePipe, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (showVoterCount()) {
      <div class="lb-total">
        <mat-icon class="icon-filled">groups</mat-icon>
        <span aria-live="polite">
          <strong>{{ tally().totalVoters }}</strong>
          {{ (tally().totalVoters === 1 ? 'family member has voted' : 'family members have voted') | t }}
        </span>
      </div>
    }

    @if (picksInTop5() > 0) {
      <p class="lb-picks" animate.enter="enter-pop">
        <mat-icon class="icon-filled">favorite</mat-icon>
        {{ (picksInTop5() === 1 ? '{n} of your picks is in the top 5!' : '{n} of your picks are in the top 5!') | t: { n: picksInTop5() } }}
      </p>
    }

    <ol class="lb" [style.height.px]="visible().length * rowH" [attr.aria-label]="'Leaderboard' | t">
      @for (row of stableRows(); track row.name.id) {
        @if (row.position < visible().length) {
          <li
            class="lb-row"
            [class.mine]="myPicks().includes(row.name.id)"
            [class.top]="row.rank <= 3 && row.votes > 0"
            [style.transform]="'translateY(' + row.position * rowH + 'px)'"
            animate.enter="enter-fade"
            [attr.aria-label]="'{name}: {votes} votes, rank {rank}' | t: { name: row.name.name, votes: row.votes, rank: row.rank }"
          >
            <span class="lb-rank">{{ medal(row.rank, row.votes) || row.rank }}</span>
            <span class="lb-main">
              <span class="lb-name">
                <span class="name-display">{{ row.name.name }}</span>
                @if (row.name.name | native: row.name.gender : row.name; as nat) {
                  <span class="lb-native">{{ nat }}</span>
                }
                @if (myPicks().includes(row.name.id)) {
                  <span class="tag tag-suggested"><mat-icon>favorite</mat-icon>{{ 'Your pick' | t }}</span>
                }
              </span>
              @if (row.name.meaning) {
                <span class="lb-meaning">{{ row.name.meaning }}</span>
              }
              <span class="lb-bar"><span class="lb-fill" [style.width.%]="barWidth(row.votes)"></span></span>
            </span>
            <span class="lb-count">
              <strong>{{ row.votes }}</strong>
              <small>{{ row.pct.toFixed(0) }}%</small>
            </span>
          </li>
        }
      }
    </ol>

    @if (hiddenCount() > 0) {
      <p class="muted lb-more">{{ (hiddenCount() === 1 ? 'and {n} more name' : 'and {n} more names') | t: { n: hiddenCount() } }}</p>
    }
  `,
})
export class Leaderboard {
  readonly names = input.required<readonly PollName[]>();
  readonly ballots = input.required<readonly Ballot[]>();
  readonly myPicks = input<readonly string[]>([]);
  readonly mode = input<ResultsMode>('full');
  /** The family can hide how many people voted (poll.display.showVoterCount). */
  readonly showVoterCount = input(true);

  protected readonly rowH = ROW_H;
  protected readonly medal = medal;

  protected readonly tally = computed(() => computeTally(this.names(), this.ballots()));
  protected readonly visible = computed(() => {
    const rows = this.tally().rows;
    return this.mode() === 'top3' ? rows.slice(0, 3) : rows;
  });
  protected readonly hiddenCount = computed(() => this.tally().rows.length - this.visible().length);
  private readonly maxVotes = computed(() => Math.max(1, ...this.tally().rows.map((r) => r.votes)));

  /** Rows in a stable DOM order (by id), each with its current visual position. */
  protected readonly stableRows = computed(() =>
    this.tally()
      .rows.map((r, position) => ({ ...r, position }))
      .sort((a, b) => a.name.id.localeCompare(b.name.id)),
  );

  protected readonly picksInTop5 = computed(() => {
    const picks = new Set(this.myPicks());
    return this.tally()
      .rows.filter((r) => r.rank <= 5 && r.votes > 0)
      .filter((r) => picks.has(r.name.id)).length;
  });

  protected barWidth(votes: number): number {
    return Math.max(2, (votes / this.maxVotes()) * 100);
  }
}
