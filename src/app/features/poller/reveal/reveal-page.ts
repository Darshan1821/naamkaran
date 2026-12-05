import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { I18n } from '../../../core/i18n/i18n.service';
import { TPipe } from '../../../core/i18n/t.pipe';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { SEX_ICONS } from '../../../core/models/baby.model';
import { Guess } from '../../../core/models/keepsake.model';
import { DEFAULT_REVEAL_STYLE, Reveal } from '../../../core/models/poll.model';
import { KeepsakeService } from '../../../core/services/keepsake.service';
import { MetaService } from '../../../core/services/meta.service';
import { RevealService } from '../../../core/services/reveal.service';
import { formatDate } from '../../../core/utils/date-utils';
import { downloadIcs } from '../../../core/utils/ics';
import { nameKey } from '../../../core/utils/name-utils';
import { Countdown } from '../../../shared/components/countdown/countdown';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';
import { NotFound } from '../../not-found/not-found';
import { PollerContext } from '../poller-context';
import { BlessingsWall } from '../components/blessings-wall';
import { ShagunCard } from '../components/shagun-card';
import { RevealExperience } from './reveal-experience';

const RETRY_DELAYS = [0, 1500, 3000, 6000, 10000];

/** Public reveal page: no sign-in needed. */
@Component({
  selector: 'app-reveal-page',
  imports: [TPipe, RevealExperience, BlessingsWall, ShagunCard, Countdown, Skeleton, NotFound, RouterLink, MatButtonModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .keepsake-links {
      justify-content: center;
      margin: 16px auto 0;
    }
  `,
  template: `
    @switch (view()) {
      @case ('loading') {
        <div class="poller-page"><app-skeleton variant="block" [count]="1" [height]="420" /></div>
      }
      @case ('missing') {
        <app-not-found [title]="'This link doesn\\'t look right' | t" [message]="'Please check the link the parents shared with you.' | t" />
      }
      @case ('none') {
        <main class="reveal-wait hero-bg hero-bg-center">
          <div class="rw-inner" animate.enter="enter-up">
            <div class="eyebrow">{{ ctx.coupleName() }}</div>
            <h1>{{ "The name hasn't been revealed yet" | t }}</h1>
            <p class="muted">{{ 'Stay tuned! The parents will share it soon.' | t }}</p>
            <a mat-flat-button [routerLink]="['/p', pollId()]"><mat-icon>how_to_vote</mat-icon> {{ 'Go to the poll' | t }}</a>
          </div>
        </main>
      }
      @case ('countdown') {
        @if (ctx.poll(); as poll) {
          <main class="reveal-wait hero-bg hero-bg-center">
            <div class="rw-inner" animate.enter="enter-up">
              <div class="eyebrow">{{ 'The big reveal' | t }}</div>
              <h1>{{ "{family} will reveal our little one's name in" | t: { family: poll.coupleDisplayName } }}</h1>
              @if (poll.revealAt) {
                <app-countdown [target]="poll.revealAt" size="big" (reached)="fetch()" />
                <p class="muted">{{ revealWhen() }}</p>
              }
              <div class="baby-card rw-baby">
                <span [class]="'baby-icon sex-' + poll.babySex"><mat-icon class="icon-filled">{{ sexIcon() }}</mat-icon></span>
                <div class="baby-meta">
                  @if (poll.babyDob && poll.display.showDob) { <strong>{{ 'Born {date}' | t: { date: dob() } }}</strong> }
                  @if (poll.rashiLabel && poll.display.showRashi) {
                    <span class="muted">{{ poll.rashiLabel }} · {{ poll.nakshatraLabel }}</span>
                  }
                </div>
              </div>
              <div class="row rw-actions">
                <button mat-flat-button (click)="addToCalendar()"><mat-icon>event</mat-icon> {{ 'Add to calendar' | t }}</button>
                <a mat-button [routerLink]="['/p', poll.id]">{{ 'Back to the poll' | t }}</a>
              </div>
            </div>
          </main>
        }
      }
      @case ('fetching') {
        <main class="reveal-wait hero-bg hero-bg-center">
          <div class="rw-inner">
            <div class="rx-spark" aria-hidden="true">✦</div>
            <h1>{{ 'Getting the envelope ready…' | t }}</h1>
            <p class="muted" aria-live="polite">{{ fetchMessage() | t }}</p>
          </div>
        </main>
      }
      @case ('revealed') {
        @if (reveal(); as r) {
          <app-reveal-experience
            [reveal]="r"
            [coupleDisplayName]="ctx.coupleName()"
            [shareUrl]="ctx.revealUrl()"
            [pickedByMe]="pickedByMe()"
            [showRashi]="ctx.poll()?.display?.showRashi ?? true"
            [revealStyle]="ctx.poll()?.revealStyle ?? defaultStyle"
            [myGuess]="myGuess()"
            [nameGender]="ctx.babyNameGender()"
            [ownSpelling]="ctx.spellingOf(r.finalName)"
            (finished)="shown.set(true)"
          />
          @if (shown()) {
            @if (ctx.poll(); as poll) {
              @if (poll.revealStyle.blessings !== 'off') {
                <app-blessings-wall [babyName]="r.finalName" [mode]="poll.revealStyle.blessings" />
              }
              @if (poll.revealStyle.shagun && poll.revealStyle.upiId) {
                <app-shagun-card [upiId]="poll.revealStyle.upiId" [upiName]="poll.revealStyle.upiName" [babyName]="r.finalName" />
              }
            }
            <div class="row keepsake-links">
              <a mat-stroked-button [routerLink]="['/p', pollId(), 'certificate']"><mat-icon>workspace_premium</mat-icon> {{ 'Naming certificate' | t }}</a>
            </div>
          }
          <p class="poller-foot muted small"><a [routerLink]="['/p', pollId()]">{{ 'Back to the poll' | t }}</a></p>
        }
      }
    }
  `,
})
export class RevealPage {
  protected readonly i18n = inject(I18n);
  readonly pollId = input.required<string>();
  protected readonly ctx = inject(PollerContext);
  private readonly revealSvc = inject(RevealService);
  private readonly meta = inject(MetaService);
  private readonly keepsake = inject(KeepsakeService);

  protected readonly reveal = signal<Reveal | null>(null);
  /** The animation has finished: show the blessings wall (it may mention the name). */
  protected readonly shown = signal(false);
  /** The viewer's own guess, read once the name is out. */
  protected readonly myGuess = signal<Guess | null>(null);
  protected readonly defaultStyle = DEFAULT_REVEAL_STYLE;
  private readonly fetching = signal(false);
  protected readonly fetchMessage = signal('');
  private fetchedFor = '';
  private destroyed = false;

  protected readonly view = computed(() => {
    const p = this.ctx.poll();
    if (p === undefined) return 'loading';
    if (p === null) return 'missing';
    if (this.reveal()) return 'revealed';
    if (this.fetching()) return 'fetching';
    if (p.revealStatus === 'none') return 'none';
    if (this.ctx.revealLive()) return 'fetching';
    return 'countdown';
  });

  protected readonly sexIcon = computed(() => SEX_ICONS[this.ctx.poll()?.babySex ?? 'unspecified']);
  protected readonly dob = computed(() =>
    formatDate(this.ctx.poll()?.babyDob, { day: 'numeric', month: 'long', year: 'numeric' }, this.i18n.locale()),
  );
  protected readonly revealWhen = computed(() => {
    const at = this.ctx.poll()?.revealAt;
    return at ? at.toLocaleString(this.i18n.locale(), { dateStyle: 'full', timeStyle: 'short' }) : '';
  });

  protected readonly pickedByMe = computed(() => {
    const r = this.reveal();
    if (!r) return false;
    const key = nameKey(r.finalName);
    const picks = new Set(this.ctx.myPicks());
    return (this.ctx.allNames() ?? []).some((n) => picks.has(n.id) && n.nameLower === key);
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.destroyed = true));
    effect(() => this.ctx.use(this.pollId()));
    // Never put the name in the title / preview tags.
    this.meta.set({ title: '🎉 Meet our little one! · Naamkaran', description: 'Our little one has a name! Tap to find out.' });

    // Fetch as soon as the reveal is live (on load or when the poll doc changes, e.g. "Reveal now").
    effect(() => {
      const p = this.ctx.poll();
      if (!p || !this.ctx.revealLive()) return;
      const key = `${p.id}|${p.revealAt?.getTime() ?? ''}`;
      if (key === this.fetchedFor) return;
      this.fetchedFor = key;
      untracked(() => void this.fetch());
    });

    // Their own guess ("You guessed right!"), once the reveal is out and they're signed in.
    effect(() => {
      const p = this.ctx.poll();
      const u = this.ctx.voter();
      if (!p || !u || !this.reveal() || !p.revealStyle.guessing) return;
      untracked(() => {
        this.keepsake
          .myGuess(p.id, u.uid)
          .then((g) => this.myGuess.set(g))
          .catch(() => this.myGuess.set(null));
      });
    });

    // Reveal undone by the admin → reset.
    effect(() => {
      const p = this.ctx.poll();
      if (p && p.revealStatus === 'none' && untracked(() => this.reveal())) {
        this.reveal.set(null);
        this.shown.set(false);
        this.fetchedFor = '';
      }
    });
  }

  /** Fetches reveal/main, retrying a few times to absorb clock skew between device and server. */
  protected async fetch(): Promise<void> {
    if (this.fetching() || this.reveal()) return;
    this.fetching.set(true);
    this.fetchMessage.set('');
    try {
      for (const [i, delay] of RETRY_DELAYS.entries()) {
        if (this.destroyed) return;
        if (delay) await new Promise((r) => setTimeout(r, delay));
        try {
          const r = await this.revealSvc.fetchReveal(this.pollId());
          if (r) {
            this.reveal.set(r);
            return;
          }
        } catch (err) {
          console.warn(err);
        }
        if (i >= 1) this.fetchMessage.set('Almost there… syncing with the parents’ clock.');
      }
      this.fetchMessage.set('The reveal isn’t ready yet. Please refresh in a moment.');
    } finally {
      this.fetching.set(false);
    }
  }

  protected addToCalendar(): void {
    const p = this.ctx.poll();
    if (!p?.revealAt) return;
    downloadIcs({
      title: `${p.coupleDisplayName}'s baby name reveal 🎉`,
      description: 'Join the big name reveal for our little one!',
      start: p.revealAt,
      url: this.ctx.revealUrl(),
    });
  }
}
