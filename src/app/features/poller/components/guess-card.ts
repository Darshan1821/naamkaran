import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { I18n } from '../../../core/i18n/i18n.service';
import { TPipe } from '../../../core/i18n/t.pipe';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { catchError, distinctUntilChanged, of, switchMap } from 'rxjs';
import { Guess } from '../../../core/models/keepsake.model';
import { KeepsakeService } from '../../../core/services/keepsake.service';
import { PrefsSync } from '../../../core/services/prefs-sync.service';
import { ToastService } from '../../../core/services/toast.service';
import { PollerContext } from '../poller-context';

/**
 * "Guess the name": the voter predicts the parents' final pick. Private until the reveal, which
 * shows how many guessed right and who. Changeable while voting is open.
 */
@Component({
  selector: 'app-guess-card',
  imports: [TPipe, MatButtonModule, MatIconModule, MatProgressSpinnerModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visible()) {
      <section class="nk-card guess" aria-labelledby="guess-h" animate.enter="enter-up">
        <h2 id="guess-h"><mat-icon aria-hidden="true">track_changes</mat-icon> {{ 'Guess the name' | t }}</h2>
        @if (ctx.acceptingVotes()) {
          <p class="muted">
            {{ "Which name do you think {family} will choose? It doesn't have to be one you voted for." | t: { family: ctx.coupleName() } }}
          </p>
          <div class="guess-grid" role="radiogroup" aria-labelledby="guess-h">
            @for (n of ctx.names(); track n.id) {
              <button
                type="button"
                role="radio"
                class="guess-opt name-display"
                [class.on]="selected() === n.id"
                [attr.aria-checked]="selected() === n.id"
                (click)="choose(n.id)"
              >
                @if (selected() === n.id) { <mat-icon aria-hidden="true">check</mat-icon> }
                {{ n.name }}
              </button>
            }
          </div>
          <div class="guess-actions">
            @if (mine(); as g) {
              <span class="small saved">
                <mat-icon aria-hidden="true">lock</mat-icon>
                {{ 'Your guess:' | t }} <strong class="name-display">{{ g.name }}</strong>
              </span>
            }
            <span class="spacer"></span>
            @if (mine() && !dirty()) {
              <button mat-button type="button" (click)="remove()" [disabled]="busy()">{{ 'Take back my guess' | t }}</button>
            } @else {
              <button mat-flat-button type="button" (click)="save()" [disabled]="!selected() || busy() || !dirty()">
                @if (busy()) { <mat-spinner diameter="18" /> }
                {{ (mine() ? 'Change my guess' : 'Lock in my guess') | t }}
              </button>
            }
          </div>
          <p class="muted small note">
            {{ "Only the family sees guesses. If you guess right, you'll be named on the reveal page as" | t }}
            <strong>{{ shownAs() }}</strong>{{ 'guess-note-end' | t }} {{ 'You can change your guess until voting closes.' | t }}
          </p>
        } @else if (mine(); as g) {
          <p>
            {{ 'You guessed' | t }} <strong class="name-display">{{ g.name }}</strong>{{ 'guessed-end' | t }}
            {{ "Find out if you're right at the" | t }} <a [routerLink]="['/p', ctx.pollId(), 'reveal']">{{ 'name reveal' | t }}</a>{{ 'reveal-link-end' | t }}
          </p>
        }
      </section>
    }
  `,
  styles: `
    .guess h2 {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0 0 6px;
      font-size: 1.2rem;
    }
    .guess h2 mat-icon {
      color: var(--nk-gold-text);
    }
    .guess-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 12px 0;
    }
    .guess-opt {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      min-height: 44px;
      padding: 0 16px;
      border-radius: 999px;
      border: 1px solid var(--nk-line);
      background: var(--nk-surface);
      color: inherit;
      font-size: 1.05rem;
      cursor: pointer;
      transition: background 0.15s ease, border-color 0.15s ease;
    }
    .guess-opt:hover {
      border-color: var(--nk-gold-text);
    }
    .guess-opt:focus-visible {
      outline: 2px solid var(--mat-sys-primary);
      outline-offset: 2px;
    }
    .guess-opt.on {
      background: color-mix(in srgb, var(--nk-marigold) 26%, transparent);
      border-color: var(--nk-gold-text);
      font-weight: 600;
    }
    .guess-opt mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
    }
    .guess-actions {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }
    .saved {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .saved mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
      color: var(--nk-gold-text);
    }
    .spacer {
      flex: 1;
    }
    .note {
      margin: 10px 0 0;
    }
  `,
})
export class GuessCard {
  protected readonly i18n = inject(I18n);
  protected readonly ctx = inject(PollerContext);
  private readonly keepsake = inject(KeepsakeService);
  private readonly prefs = inject(PrefsSync);
  private readonly toast = inject(ToastService);

  private readonly key = computed(() => {
    const p = this.ctx.poll();
    const u = this.ctx.voter();
    return p && u && p.revealStyle.guessing ? `${p.id}|${u.uid}` : null;
  });
  protected readonly mine = toSignal<Guess | null | undefined>(
    toObservable(this.key).pipe(
      distinctUntilChanged(),
      switchMap((k) => {
        if (!k) return of(null);
        const [pollId, uid] = k.split('|');
        return this.keepsake.myGuess$(pollId, uid).pipe(catchError(() => of(null)));
      }),
    ),
    { initialValue: undefined },
  );

  protected readonly selected = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly dirty = computed(() => !!this.selected() && this.selected() !== (this.mine()?.nameId ?? null));
  protected readonly visible = computed(
    () =>
      !!this.key() &&
      this.mine() !== undefined &&
      (this.ctx.acceptingVotes() ? this.ctx.names().length > 1 && this.ctx.onGuestList() : !!this.mine()),
  );
  /** The name the family sees on the vote, else the Google name. */
  protected readonly shownAs = computed(
    () => this.ctx.myVote()?.displayName || this.prefs.identity()?.displayName || this.ctx.voter()?.displayName || 'A guest',
  );

  constructor() {
    // Start from the saved guess.
    effect(() => {
      const g = this.mine();
      if (g) this.selected.set(g.nameId);
    });
  }

  protected choose(id: string): void {
    this.selected.set(id);
  }

  protected async save(): Promise<void> {
    const p = this.ctx.poll();
    const u = this.ctx.voter();
    const name = this.ctx.names().find((n) => n.id === this.selected());
    if (!p || !u || !name) return;
    this.busy.set(true);
    try {
      await this.keepsake.saveGuess(p.id, u.uid, name, this.shownAs(), !!this.mine());
      this.toast.success(this.i18n.t('Guess locked in: {name} 🎯', { name: name.name }));
    } catch (err) {
      this.toast.error(err, 'Your guess couldn’t be saved. Voting may have closed.');
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(): Promise<void> {
    const p = this.ctx.poll();
    const u = this.ctx.voter();
    if (!p || !u) return;
    this.busy.set(true);
    try {
      await this.keepsake.removeGuess(p.id, u.uid);
      this.selected.set(null);
      this.toast.info('Guess taken back');
    } catch (err) {
      this.toast.error(err);
    } finally {
      this.busy.set(false);
    }
  }
}
