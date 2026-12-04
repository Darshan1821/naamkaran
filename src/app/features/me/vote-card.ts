import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { VoteView } from './vote-view';

/** One poll in "My votes". The whole card links to the poll; buttons sit above that link. */
@Component({
  selector: 'app-vote-card',
  imports: [RouterLink, MatButtonModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'vote-card nk-card', '[class.is-gone]': "v().status === 'gone'" },
  template: `
    @let v = this.v();
    <p class="vc-baby">{{ v.baby }}</p>
    <div class="vc-head">
      <h3 class="vc-title">
        @if (v.link.length) {
          <a [routerLink]="v.link" class="stretched">{{ v.title }}</a>
        } @else {
          {{ v.title }}
        }
      </h3>
      <span class="me-status" [class]="'me-status st-' + v.status">
        <mat-icon aria-hidden="true">{{ v.statusIcon }}</mat-icon>{{ v.statusLabel }}
      </span>
    </div>
    @if (v.timing) {
      <p class="vc-timing" [class.urgent]="v.urgent">
        @if (v.urgent) {
          <mat-icon aria-hidden="true">schedule</mat-icon>
        }
        {{ v.timing }}
      </p>
    }
    @if (v.isHost) {
      <span class="tag vc-host"><mat-icon>home</mat-icon> Your family's poll</span>
    }

    @if (v.finalName) {
      <div class="vc-reveal" [class.won]="v.won">
        <span class="small">It's</span>
        <strong class="name-display">{{ v.finalName }}</strong>
        @if (v.won) {
          <span class="won-pill">🎉 Your pick won!</span>
        }
      </div>
    }

    @if (v.picksHidden) {
      @if (v.status !== 'gone') {
        <p class="muted small">Your picks are hidden while the poll is paused.</p>
      }
    } @else {
      <ul class="vc-picks" [attr.aria-label]="'Your picks for ' + v.title">
        @for (p of v.picks; track $index) {
          <li class="pick" [class.removed]="p.removed" [class.won]="p.won">
            {{ p.name }}@if (p.medal) {<span class="medal" aria-hidden="true">{{ p.medal }}</span>}
            @if (p.removed) {<span class="visually-hidden">(removed from the poll)</span>}
          </li>
        }
      </ul>
      @if (!v.resultsVisible && v.status !== 'gone') {
        <p class="muted small vc-note">
          <mat-icon aria-hidden="true">visibility_off</mat-icon>
          {{ v.status === 'open' ? 'Results are shown after the poll closes' : 'Results are private to the family' }}
        </p>
      }
    }

    <p class="vc-when muted small">Voted {{ v.votedAt }}@if (v.changedAt) { · changed {{ v.changedAt }}}</p>

    @if (v.status !== 'gone') {
      <div class="vc-actions">
        @switch (v.status) {
          @case ('open') {
            @if (v.canChange) {
              <a mat-flat-button [routerLink]="['/p', v.pollId]" [queryParams]="{ change: 1 }">
                <mat-icon>edit</mat-icon> Change my vote
              </a>
            }
            <a mat-stroked-button [routerLink]="['/p', v.pollId]">View poll</a>
          }
          @case ('revealed') {
            <a mat-flat-button [routerLink]="['/p', v.pollId, 'reveal']"><mat-icon>celebration</mat-icon> See the reveal</a>
          }
          @case ('closed') {
            @if (v.resultsVisible) {
              <a mat-flat-button [routerLink]="['/p', v.pollId, 'results']"><mat-icon>leaderboard</mat-icon> Results</a>
            }
            <a mat-stroked-button [routerLink]="['/p', v.pollId]">View poll</a>
          }
          @default {
            <a mat-stroked-button [routerLink]="['/p', v.pollId]">View poll</a>
          }
        }
      </div>
    }
  `,
})
export class VoteCard {
  readonly v = input.required<VoteView>();
}
