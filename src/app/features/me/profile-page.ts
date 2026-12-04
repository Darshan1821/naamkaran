import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { MyActivityService } from '../../core/services/my-activity.service';
import { ThemePicker } from '../../shared/components/theme-picker/theme-picker';
import { InitialsPipe } from '../../shared/pipes/initials.pipe';
import { AccountActions, maskEmail } from '../public/account-items';
import { toVoteView } from './vote-view';

/** The poller's account: identity, activity counts, appearance, switch account / sign out. */
@Component({
  selector: 'app-profile-page',
  imports: [RouterLink, MatButtonModule, MatIconModule, ThemePicker, InitialsPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (actions.auth.user(); as u) {
      <section class="profile-id" aria-label="Your account">
        <span class="avatar avatar-xl">
          @if (u.photoURL) {
            <img [src]="u.photoURL" alt="" referrerpolicy="no-referrer" />
          } @else {
            {{ u.displayName ?? u.email | initials }}
          }
        </span>
        <h1>{{ u.displayName || 'Your account' }}</h1>
        <p class="email">
          <span>{{ showEmail() ? u.email : mask(u.email) }}</span>
          <button mat-button type="button" class="show-btn" (click)="showEmail.set(!showEmail())" [attr.aria-pressed]="showEmail()">
            {{ showEmail() ? 'Hide' : 'Show' }}
          </button>
        </p>
        <p class="muted small google"><mat-icon aria-hidden="true">verified_user</mat-icon> Signed in with Google</p>
      </section>

      <div class="stat-row">
        <a class="stat nk-card" routerLink="/me/votes">
          <strong>{{ count(activity.votes()) }}</strong><span>{{ activity.votes()?.length === 1 ? 'vote' : 'votes' }}</span>
        </a>
        <a class="stat nk-card" routerLink="/me/suggestions">
          <strong>{{ count(activity.suggestions()) }}</strong><span>{{ activity.suggestions()?.length === 1 ? 'idea' : 'ideas' }}</span>
        </a>
        <a class="stat nk-card" routerLink="/me/votes">
          <strong>{{ wins() ?? '–' }}</strong><span>{{ wins() === 1 ? 'win' : 'wins' }} 🎉</span>
        </a>
      </div>

      <section class="nk-card profile-sec" aria-labelledby="appearance-h">
        <h2 id="appearance-h">Appearance</h2>
        <app-theme-picker />
        <p class="muted small">Auto follows your phone's light or dark setting. Saved on this device.</p>
      </section>

      <details class="nk-card profile-sec privacy">
        <summary><mat-icon aria-hidden="true">lock</mat-icon><span>Your privacy</span><mat-icon class="chev" aria-hidden="true">expand_more</mat-icon></summary>
        <ul>
          <li>The parents of a poll (and the Naamkaran team) see your name, email and picks <strong>for that poll only</strong>.</li>
          <li>Other voters never see who you are. Live results show only totals.</li>
          <li>Names you suggest show your name to the parents.</li>
          <li>We use your Google account only so each person votes once.</li>
        </ul>
      </details>

      <div class="profile-actions">
        <button mat-stroked-button type="button" (click)="actions.switchAccount()"><mat-icon>swap_horiz</mat-icon> Switch account</button>
        <button mat-button type="button" class="danger-text" (click)="actions.signOut()"><mat-icon>logout</mat-icon> Sign out</button>
      </div>
    }
  `,
})
export class ProfilePage {
  protected readonly actions = inject(AccountActions);
  protected readonly activity = inject(MyActivityService);
  protected readonly mask = maskEmail;
  protected readonly showEmail = signal(false);

  private readonly cards = toSignal(this.activity.voteCards$, { initialValue: undefined });
  /** Revealed polls where one of your picks became the name. */
  protected readonly wins = computed(() => {
    const cards = this.cards();
    if (!cards) return null;
    const now = Date.now();
    return cards.filter((c) => toVoteView(c, now, null).won).length;
  });

  protected count(list: readonly unknown[] | null | undefined): string {
    return list ? String(list.length) : '–';
  }
}
