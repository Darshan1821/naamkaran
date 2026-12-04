import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { APP_INFO, DEVELOPER } from '../../core/config/app-info';
import { FeedbackType } from '../../core/models/feedback.model';
import { AuthService } from '../../core/services/auth.service';
import { MyActivityService } from '../../core/services/my-activity.service';
import { ToastService } from '../../core/services/toast.service';
import { errorCode } from '../../core/utils/error-messages';
import { openFeedbackDialog } from '../../shared/components/feedback-dialog/feedback-dialog';
import { InitialsPipe } from '../../shared/pipes/initials.pipe';

/** /about: what Naamkaran is, who built it, and a way to send feedback. */
@Component({
  selector: 'app-about-page',
  imports: [RouterLink, MatButtonModule, MatIconModule, MatProgressSpinnerModule, InitialsPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="about">
      <section class="intro" animate.enter="enter-up">
        <img src="favicon.svg" alt="" width="56" height="56" />
        <h1>About {{ app.name }}</h1>
        <p class="lead">
          A gentle way for families to choose a baby name together. Parents share one link; grandparents, aunts, uncles
          and friends pick their favourites, suggest names, and join the big reveal.
        </p>
      </section>

      <section class="nk-card how" aria-labelledby="how-h">
        <h2 id="how-h">How it works</h2>
        <ol>
          <li><mat-icon class="icon-filled" aria-hidden="true">family_restroom</mat-icon><span>Parents add their baby and a shortlist of names, by rashi syllables if they like.</span></li>
          <li><mat-icon class="icon-filled" aria-hidden="true">share</mat-icon><span>They share the poll link on WhatsApp. Family votes with a Google account, one vote each.</span></li>
          <li><mat-icon class="icon-filled" aria-hidden="true">celebration</mat-icon><span>When the name is chosen, everyone gets the reveal at the same moment.</span></li>
        </ol>
      </section>

      <section class="nk-card dev" id="developer" aria-labelledby="dev-h">
        <span class="avatar avatar-lg dev-avatar" aria-hidden="true">{{ dev.name | initials }}</span>
        <div class="dev-body">
          <p class="eyebrow">The developer</p>
          <h2 id="dev-h">{{ dev.name }}</h2>
          <p class="muted role">{{ dev.role }}</p>
          <p>{{ dev.bio }}</p>
          <div class="links">
            @if (dev.github) {
              <a mat-stroked-button [href]="dev.github" target="_blank" rel="noopener"><mat-icon>code</mat-icon> GitHub</a>
            }
            @if (dev.linkedin) {
              <a mat-stroked-button [href]="dev.linkedin" target="_blank" rel="noopener"><mat-icon>work</mat-icon> LinkedIn</a>
            }
            @if (dev.website) {
              <a mat-stroked-button [href]="dev.website" target="_blank" rel="noopener"><mat-icon>language</mat-icon> Website</a>
            }
          </div>
          <p class="small muted built">Built with Angular and Firebase.</p>
        </div>
      </section>

      <section class="nk-card fb" aria-labelledby="fb-h">
        <h2 id="fb-h">Found a bug or have an idea?</h2>
        <p class="muted">Feedback, feature ideas and bug reports all help. You'll need to sign in with Google so we know it's a real person.</p>
        <div class="fb-actions">
          <button mat-flat-button (click)="feedback('feedback')" [disabled]="busy()">
            @if (busy()) { <mat-spinner diameter="18" /> } @else { <mat-icon>chat</mat-icon> }
            Send feedback
          </button>
          <button mat-stroked-button (click)="feedback('idea')" [disabled]="busy()"><mat-icon>lightbulb</mat-icon> Suggest an idea</button>
          <button mat-stroked-button (click)="feedback('bug')" [disabled]="busy()"><mat-icon>bug_report</mat-icon> Report a bug</button>
        </div>
      </section>

      <p class="back"><a routerLink="/">← Back to {{ app.name }}</a></p>
    </main>
  `,
  styles: `
    .about {
      max-width: 760px;
      margin: 0 auto;
      padding: 24px 16px 32px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .intro {
      text-align: center;
      padding: 8px 4px 4px;
    }
    .intro h1 {
      margin: 10px 0 8px;
      font-size: clamp(1.8rem, 5vw, 2.4rem);
    }
    .lead {
      margin: 0 auto;
      max-width: 56ch;
      color: var(--nk-ink-soft);
      font-size: 1.05rem;
      line-height: 1.6;
    }
    h2 {
      margin: 0 0 10px;
      font-size: 1.25rem;
    }
    .how ol {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 12px;
    }
    .how li {
      display: flex;
      gap: 12px;
      align-items: flex-start;
      line-height: 1.5;
    }
    .how mat-icon {
      color: var(--nk-gold-text);
      flex: none;
    }
    .dev {
      display: flex;
      gap: 20px;
      align-items: flex-start;
      scroll-margin-top: 72px;
    }
    .dev-avatar {
      flex: none;
      width: 72px;
      height: 72px;
      font-size: 1.5rem;
    }
    .dev-body {
      min-width: 0;
    }
    .dev h2 {
      margin: 0;
    }
    .eyebrow {
      margin: 0 0 2px;
    }
    .role {
      margin: 2px 0 10px;
    }
    .dev p {
      line-height: 1.6;
    }
    .links,
    .fb-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 12px;
    }
    .built {
      margin: 12px 0 0;
    }
    .fb p {
      margin: 0;
    }
    .back {
      text-align: center;
      margin: 8px 0 0;
    }
    @media (max-width: 599.98px) {
      .dev {
        flex-direction: column;
        align-items: center;
        text-align: center;
      }
      .links {
        justify-content: center;
      }
      .fb-actions > * {
        flex: 1 1 100%;
      }
    }
  `,
})
export class AboutPage {
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly toast = inject(ToastService);
  private readonly activity = inject(MyActivityService);

  protected readonly app = APP_INFO;
  protected readonly dev = DEVELOPER;
  protected readonly busy = signal(false);

  protected async feedback(type: FeedbackType): Promise<void> {
    if (!this.auth.isGoogleUser()) {
      this.busy.set(true);
      try {
        await this.auth.signInWithGoogle();
      } catch (err) {
        if (errorCode(err) !== 'auth/popup-closed-by-user') this.toast.error(err, 'Sign-in didn’t work. Please try again.');
        return;
      } finally {
        this.busy.set(false);
      }
      if (!this.auth.isGoogleUser()) return;
    }
    const coupleId = this.activity.ownedCoupleId();
    openFeedbackDialog(this.dialog, { context: coupleId ? 'family' : 'poller', coupleId, type });
  }
}
