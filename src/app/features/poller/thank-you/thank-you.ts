import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { TPipe } from '../../../core/i18n/t.pipe';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterLink } from '@angular/router';
import { firstName } from '../../../core/utils/name-utils';
import { QrShare } from '../../../shared/components/qr-share/qr-share';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';
import { NotFound } from '../../not-found/not-found';
import { GuessCard } from '../components/guess-card';
import { PollHero } from '../components/poll-hero';
import { ResultsSection } from '../components/results-section';
import { RevealCountdownCard } from '../components/reveal-countdown-card';
import { SignInCard } from '../components/sign-in-card';
import { SuggestionsPanel } from '../components/suggestions-panel';
import { WhoVoted } from '../components/who-voted';
import { NameTalk } from '../components/name-talk';
import { PollerContext } from '../poller-context';

@Component({
  selector: 'app-thank-you',
  imports: [TPipe, 
    PollHero,
    GuessCard,
    SignInCard,
    ResultsSection,
    RevealCountdownCard,
    SuggestionsPanel,
    WhoVoted,
    NameTalk,
    QrShare,
    Skeleton,
    NotFound,
    RouterLink,
    MatButtonModule,
    MatIconModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .change-block {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      margin-top: 8px;
    }
    .new-names {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      margin: 0;
      text-align: left;
      padding: 6px 14px;
      border-radius: 999px;
      background: color-mix(in srgb, var(--nk-marigold) 20%, transparent);
      color: var(--nk-gold-ink);
      font-weight: 600;
    }
    .new-names mat-icon {
      flex: none;
    }
    .change-note {
      margin: 0;
    }
    .all-votes {
      align-self: center;
      min-height: 44px;
    }
  `,
  template: `
    @if (ctx.poll() === null) {
      <app-not-found [title]="'This poll link doesn\\'t look right' | t" [message]="'Please check the link the parents shared with you.' | t" />
    } @else if (ctx.poll(); as poll) {
      <app-poll-hero [poll]="poll" [cover]="ctx.cover()" [compact]="true" />
      <div class="poller-page">
        @if (ctx.revealScheduled() && poll.revealAt) {
          <app-reveal-countdown-card [pollId]="poll.id" [revealAt]="poll.revealAt" />
        }

        @if (ctx.user() === undefined || (ctx.voter() && ctx.myVote() === undefined)) {
          <app-skeleton variant="block" [count]="1" [height]="200" />
        } @else if (!ctx.voter()) {
          <app-sign-in-card heading="Sign in to see your vote" />
        } @else if (ctx.myVote()) {
          <section class="thanks nk-card hero-bg hero-bg-center" animate.enter="enter-up">
            <svg class="thanks-art" viewBox="0 0 120 120" aria-hidden="true">
              <circle cx="60" cy="60" r="56" fill="rgba(232,163,61,.15)" />
              <path d="M60 92 C 20 66, 26 30, 50 34 C 56 35, 59 40, 60 44 C 61 40, 64 35, 70 34 C 94 30, 100 66, 60 92 Z" fill="#E9A6A6" />
              <circle cx="38" cy="26" r="4" fill="#E8A33D" />
              <circle cx="92" cy="40" r="3" fill="#8FB9A8" />
              <circle cx="24" cy="70" r="3" fill="#8FB9A8" />
              <circle cx="98" cy="78" r="4" fill="#E8A33D" />
            </svg>
            <h1>{{ name() ? ('Thank you, {name}!' | t: { name: name() }) : ('Thank you!' | t) }}</h1>
            <p class="muted">{{ 'Your vote means the world to {family}.' | t: { family: poll.coupleDisplayName } }}</p>
            <p class="picks">
              {{ 'You voted for:' | t }}
              @for (n of ctx.myPickNames(); track n; let last = $last) {
                <strong class="name-display">{{ n }}</strong>{{ last ? '' : ', ' }}
              }
            </p>
            @if (ctx.canChangeVote()) {
              <div class="change-block">
              @if (newCount()) {
                <p class="new-names" role="status">
                  <mat-icon>fiber_new</mat-icon>
                  {{ (newCount() === 1 ? '{n} new name has been added since you voted.' : '{n} new names have been added since you voted.') | t: { n: newCount() } }}
                </p>
              }
              <a mat-stroked-button class="change-btn" [routerLink]="['/p', poll.id]" [queryParams]="{ change: 1 }">
                <mat-icon>edit</mat-icon> {{ 'Change my vote' | t }}
              </a>
              <p class="muted small change-note">{{ 'You can change your picks until the poll closes.' | t }}</p>
              </div>
            }
          </section>

          <app-guess-card />

          <section class="nk-card">
            <h3>{{ 'Share this poll with family' | t }}</h3>
            <p class="muted small">{{ 'The more voices, the merrier!' | t }}</p>
            <app-qr-share [url]="ctx.pollUrl()" [message]="ctx.shareMessage()" [shareTitle]="poll.title" [showQr]="false" [label]="'Poll link' | t" />
          </section>

          <a mat-button class="all-votes" routerLink="/me/votes">
            <mat-icon>how_to_vote</mat-icon> {{ 'See all your votes' | t }} <mat-icon iconPositionEnd>arrow_forward</mat-icon>
          </a>

          <app-suggestions-panel />
          <app-who-voted />
          <app-results-section />
          <app-name-talk />
        }

        <footer class="poller-foot muted small">
          <a [routerLink]="['/p', poll.id, 'results']">{{ 'Results' | t }}</a> ·
          <a [routerLink]="['/p', poll.id, 'reveal']">{{ 'Name reveal' | t }}</a> ·
          <a routerLink="/">Naamkaran</a>
        </footer>
      </div>
    } @else {
      <div class="poller-page"><app-skeleton variant="block" [count]="2" [height]="220" /></div>
    }
  `,
})
export class ThankYou {
  readonly pollId = input.required<string>();
  protected readonly ctx = inject(PollerContext);
  private readonly router = inject(Router);
  protected readonly name = computed(() => firstName(this.ctx.voter()?.displayName));
  protected readonly newCount = computed(() => this.ctx.newNameIds().size);

  constructor() {
    effect(() => this.ctx.use(this.pollId()));
    // Signed in but hasn't voted yet → back to the ballot.
    effect(() => {
      if (this.ctx.revealLive()) {
        void this.router.navigate(['/p', this.pollId(), 'reveal'], { replaceUrl: true });
        return;
      }
      if (this.ctx.voter() && this.ctx.myVote() === null && this.ctx.poll()) {
        void this.router.navigate(['/p', this.pollId()], { replaceUrl: true });
      }
    });
  }
}
