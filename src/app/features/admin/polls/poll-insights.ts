import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { catchError, distinctUntilChanged, of, switchMap } from 'rxjs';
import { Guess } from '../../../core/models/keepsake.model';
import { Poll, PollName, Suggestion, Vote } from '../../../core/models/poll.model';
import { KeepsakeService } from '../../../core/services/keepsake.service';
import { computeInsights } from '../../../core/utils/insights';

/**
 * Family-only insights on the Results tab: who loved which name by family side, turnout,
 * how suggestions fared and what guests are guessing. Computed in the browser from live data.
 */
@Component({
  selector: 'app-poll-insights',
  imports: [MatIconModule, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (insights(); as i) {
      <section class="nk-card ins" aria-labelledby="ins-h">
        <h3 id="ins-h"><mat-icon aria-hidden="true">insights</mat-icon> Insights</h3>

        @if (i.highlights.length) {
          <ul class="ins-highlights">
            @for (h of i.highlights; track h.text) {
              <li><mat-icon aria-hidden="true">{{ h.icon }}</mat-icon><span>{{ h.text }}</span></li>
            }
          </ul>
        }

        <h4>By family side</h4>
        @if (onlyUnknown()) {
          <p class="muted small">
            None of the voters said how they're related yet. Guests can add it when they vote (“You are the baby's…”), and it shows up here.
          </p>
        } @else {
          <div class="ins-sides">
            @for (s of i.sides; track s.side) {
              <div class="ins-side" [class]="'ins-side side-' + s.side">
                <div class="ins-side-head">
                  <strong>{{ s.label }}</strong>
                  <span class="muted small">{{ s.voters }} {{ s.voters === 1 ? 'voter' : 'voters' }}</span>
                </div>
                <ol>
                  @for (f of s.top; track f.name) {
                    <li>
                      <span class="ins-name name-display">{{ f.name }}</span>
                      <span class="ins-bar" aria-hidden="true"><span [style.width.%]="f.pct"></span></span>
                      <span class="ins-num small">{{ f.votes }}</span>
                    </li>
                  }
                </ol>
              </div>
            }
          </div>
          <p class="muted small">Sides come from the relation each voter chose. Each bar is the share of that side's voters who picked the name.</p>
        }

        <h4>Turnout</h4>
        <div class="ins-tiles">
          <div class="ins-tile"><strong>{{ i.turnout.voters }}</strong><span>voters</span></div>
          <div class="ins-tile"><strong>{{ i.turnout.last24h }}</strong><span>in the last 24 h</span></div>
          @if (i.turnout.peakDay; as d) {
            <div class="ins-tile"><strong>{{ d.count }}</strong><span>on {{ d.label }}, the busiest day</span></div>
          }
          <div class="ins-tile"><strong>{{ i.turnout.avgPicks | number: '1.0-1' }}</strong><span>names picked on average</span></div>
          <div class="ins-tile"><strong>{{ i.turnout.changed }}</strong><span>changed their vote</span></div>
          @if (i.turnout.recorded) {
            <div class="ins-tile"><strong>{{ i.turnout.recorded }}</strong><span>recorded for family without Google</span></div>
          }
          <div class="ins-tile"><strong>{{ i.turnout.saidRelation | number: '1.0-0' }}%</strong><span>said how they're related</span></div>
        </div>

        @if (i.suggestions; as s) {
          <h4>Suggestions</h4>
          <div class="ins-tiles">
            <div class="ins-tile"><strong>{{ s.total }}</strong><span>suggested</span></div>
            <div class="ins-tile"><strong>{{ s.approved }}</strong><span>added to the poll</span></div>
            <div class="ins-tile"><strong>{{ s.rejected }}</strong><span>declined</span></div>
            @if (s.pending) {
              <div class="ins-tile warn"><strong>{{ s.pending }}</strong><span>waiting for you</span></div>
            }
            <div class="ins-tile"><strong>{{ s.pickShare | number: '1.0-0' }}%</strong><span>of all picks went to suggested names</span></div>
          </div>
        }

        @if (i.guesses; as g) {
          <h4>Guess the name <span class="muted small">· only you see this</span></h4>
          <p class="small">
            {{ g.total }} {{ g.total === 1 ? 'guest has' : 'guests have' }} guessed. Most guessed:
            @for (t of g.top; track t.name; let last = $last) {
              <strong class="name-display">{{ t.name }}</strong> ({{ t.count }}){{ last ? '.' : ', ' }}
            }
          </p>
        }
      </section>
    }
  `,
  styles: `
    .ins h3 {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .ins h3 mat-icon {
      color: var(--nk-gold-text);
    }
    .ins h4 {
      margin: 20px 0 8px;
      font-size: 1rem;
    }
    .ins-highlights {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 8px;
    }
    .ins-highlights li {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 10px 12px;
      border-radius: 12px;
      background: var(--nk-surface-2);
      line-height: 1.45;
    }
    .ins-highlights mat-icon {
      flex: none;
      color: var(--nk-gold-text);
      font-size: 20px;
      width: 20px;
      height: 20px;
      margin-top: 1px;
    }
    .ins-sides {
      display: grid;
      gap: 12px;
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      margin-bottom: 8px;
    }
    .ins-side {
      padding: 12px 14px;
      border-radius: 12px;
      border: 1px solid var(--nk-line);
      border-top: 4px solid var(--side, var(--nk-line));
    }
    .side-mum {
      --side: #e9a6a6;
    }
    .side-dad {
      --side: #8fb9a8;
    }
    .side-siblings {
      --side: #a9c8e8;
    }
    .side-friends {
      --side: #e8a33d;
    }
    .ins-side-head {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 8px;
      margin-bottom: 6px;
    }
    .ins-side ol {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 6px;
    }
    .ins-side li {
      display: grid;
      grid-template-columns: minmax(0, 7.5em) 1fr auto;
      align-items: center;
      gap: 8px;
    }
    .ins-name {
      font-weight: 600;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .ins-bar {
      height: 8px;
      border-radius: 999px;
      background: var(--nk-surface-2);
      overflow: hidden;
    }
    .ins-bar span {
      display: block;
      height: 100%;
      border-radius: inherit;
      background: var(--side, var(--nk-marigold));
    }
    .ins-num {
      font-variant-numeric: tabular-nums;
      font-weight: 600;
    }
    .ins-tiles {
      display: grid;
      gap: 8px;
      grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    }
    .ins-tile {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 10px 12px;
      border-radius: 12px;
      background: var(--nk-surface-2);
    }
    .ins-tile strong {
      font-size: 1.35rem;
      font-variant-numeric: tabular-nums;
    }
    .ins-tile span {
      font-size: 0.8rem;
      color: var(--nk-ink-soft);
      line-height: 1.3;
    }
    .ins-tile.warn {
      background: color-mix(in srgb, var(--nk-marigold) 22%, transparent);
    }
  `,
})
export class PollInsights {
  readonly poll = input.required<Poll>();
  readonly names = input.required<readonly PollName[]>();
  readonly votes = input.required<readonly Vote[]>();
  readonly suggestions = input<readonly Suggestion[] | null | undefined>(null);

  private readonly keepsake = inject(KeepsakeService);

  /** Guesses are family-only; loaded only when the poll runs the game. */
  private readonly guesses = toSignal<Guess[] | null>(
    toObservable(computed(() => (this.poll().revealStyle.guessing ? this.poll().id : null))).pipe(
      distinctUntilChanged(),
      switchMap((id) => (id ? this.keepsake.guesses$(id).pipe(catchError(() => of(null))) : of(null))),
    ),
    { initialValue: null },
  );

  protected readonly insights = computed(() =>
    this.votes().length ? computeInsights(this.names(), this.votes(), this.suggestions() ?? null, this.guesses()) : null,
  );
  protected readonly onlyUnknown = computed(() => {
    const s = this.insights()?.sides ?? [];
    return s.length === 1 && s[0].side === 'unknown';
  });
}
