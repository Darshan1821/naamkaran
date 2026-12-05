import { ChangeDetectionStrategy, Component, effect, inject, input } from '@angular/core';
import { TPipe } from '../../../core/i18n/t.pipe';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';
import { NotFound } from '../../not-found/not-found';
import { PollHero } from '../components/poll-hero';
import { ResultsSection } from '../components/results-section';
import { RevealCountdownCard } from '../components/reveal-countdown-card';
import { SignInCard } from '../components/sign-in-card';
import { PollerContext } from '../poller-context';

@Component({
  selector: 'app-results-page',
  imports: [TPipe, PollHero, ResultsSection, RevealCountdownCard, SignInCard, Skeleton, NotFound, RouterLink, MatButtonModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (ctx.poll() === null) {
      <app-not-found [title]="'This poll link doesn\\'t look right' | t" [message]="'Please check the link the parents shared with you.' | t" />
    } @else if (ctx.poll(); as poll) {
      <app-poll-hero [poll]="poll" [cover]="ctx.cover()" [compact]="true" />
      <div class="poller-page">
        @if (ctx.revealScheduled() && poll.revealAt) {
          <app-reveal-countdown-card [pollId]="poll.id" [revealAt]="poll.revealAt" />
        }
        @if (ctx.revealLive()) {
          <a mat-flat-button class="reveal-cta" [routerLink]="['/p', poll.id, 'reveal']">
            <mat-icon>celebration</mat-icon> {{ 'The name has been revealed — see it now!' | t }}
          </a>
        }
        @if (!ctx.isClosed() && poll.resultsVisibility === 'after-vote' && !ctx.voter() && ctx.user() !== undefined) {
          <app-sign-in-card heading="Already voted? Sign in to see live results" />
        }
        <app-results-section />
        <a mat-button [routerLink]="['/p', poll.id]"><mat-icon>arrow_back</mat-icon> {{ 'Back to the poll' | t }}</a>
      </div>
    } @else {
      <div class="poller-page"><app-skeleton variant="rows" [count]="6" /></div>
    }
  `,
})
export class ResultsPage {
  readonly pollId = input.required<string>();
  protected readonly ctx = inject(PollerContext);

  constructor() {
    effect(() => this.ctx.use(this.pollId()));
  }
}
