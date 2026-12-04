import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { readRecentPolls } from '../../core/utils/recent-polls';

@Component({
  selector: 'app-landing',
  imports: [RouterLink, MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="landing hero-bg">
      <main class="center" animate.enter="enter-up">
        <div class="eyebrow">A family naming ceremony, online</div>
        <h1>Help a little one find their <span class="gold-text">name</span></h1>
        <p class="lead muted">
          Have a poll link from the parents? Open it to vote for your favourite names — it takes a minute,
          and you'll see how the family is voting.
        </p>

        <form class="open-link nk-card" (ngSubmit)="open()">
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="full-width">
            <mat-label>Paste your poll link</mat-label>
            <mat-icon matPrefix>link</mat-icon>
            <input matInput name="link" [ngModel]="link()" (ngModelChange)="link.set($event)" placeholder="https://…/p/abc123" />
          </mat-form-field>
          <button mat-flat-button type="submit" [disabled]="!link().trim()">Open poll</button>
          @if (error()) {
            <p class="err" role="alert">{{ error() }}</p>
          }
        </form>

        @if (recent.length) {
          <section class="recent nk-card" aria-labelledby="recent-h">
            <h2 id="recent-h">Your recent polls</h2>
            @for (r of recent; track r.pollId) {
              <a class="recent-row" [routerLink]="['/p', r.pollId]">
                <mat-icon aria-hidden="true">how_to_vote</mat-icon>
                <span class="recent-text">
                  <strong>{{ r.couple || r.title }}</strong>
                  <span class="muted small">{{ r.title }}{{ r.baby ? ' · ' + r.baby : '' }}</span>
                </span>
                <mat-icon aria-hidden="true" class="chev">chevron_right</mat-icon>
              </a>
            }
            <a mat-button routerLink="/me/votes" class="all-votes">See all your votes <mat-icon iconPositionEnd>arrow_forward</mat-icon></a>
          </section>
        }

        <ul class="steps">
          <li><mat-icon class="icon-filled">how_to_vote</mat-icon><span>Pick your favourite names</span></li>
          <li><mat-icon class="icon-filled">lightbulb</mat-icon><span>Suggest one of your own</span></li>
          <li><mat-icon class="icon-filled">celebration</mat-icon><span>Join the big name reveal</span></li>
        </ul>

        <a class="parents-cta nk-card" routerLink="/family">
          <mat-icon class="icon-filled">family_restroom</mat-icon>
          <span><strong>Parents:</strong> start your own naming poll</span>
          <mat-icon>arrow_forward</mat-icon>
        </a>
      </main>

      <footer class="foot">
        <span>Made with love for families</span>
        <a routerLink="/admin">Admin</a>
      </footer>
    </div>
  `,
  styles: `
    .landing {
      min-height: calc(100dvh - var(--nk-pub-header-h, 0px));
      display: flex;
      flex-direction: column;
    }
    .foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 16px 20px;
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-family: var(--nk-font-display);
      font-weight: 600;
      font-size: 1.2rem;
    }
    .center {
      flex: 1;
      width: 100%;
      max-width: 640px;
      margin: 0 auto;
      padding: 24px 20px 40px;
      text-align: center;
    }
    h1 {
      font-size: clamp(2.2rem, 7vw, 3.4rem);
      margin: 10px 0 14px;
    }
    .lead {
      font-size: 1.05rem;
      margin: 0 auto 24px;
    }
    .open-link {
      display: flex;
      flex-direction: column;
      gap: 12px;
      text-align: left;
    }
    .err {
      color: var(--mat-sys-error);
      margin: 0;
    }
    .recent {
      margin-top: 20px;
      text-align: left;
      display: grid;
      gap: 2px;
      padding-bottom: 8px;
    }
    .recent h2 {
      font-size: 1rem;
      margin: 0 0 6px;
    }
    .recent-row {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 56px;
      padding: 6px 8px;
      margin: 0 -8px;
      border-radius: 12px;
      color: inherit;
      text-decoration: none;
    }
    .recent-row:hover {
      background: var(--nk-surface-2);
    }
    .recent-row mat-icon {
      flex: none;
      color: var(--nk-gold-ink);
    }
    .recent-row .chev {
      color: var(--nk-ink-soft);
    }
    .recent-text {
      display: flex;
      flex-direction: column;
      min-width: 0;
      flex: 1;
    }
    .recent-text > * {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .all-votes {
      justify-self: start;
    }
    .steps {
      list-style: none;
      padding: 0;
      margin: 28px 0 0;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 12px;
    }
    .steps li {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      font-size: 0.9rem;
    }
    .steps mat-icon {
      color: var(--nk-gold-ink);
    }
    .parents-cta {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-top: 28px;
      text-align: left;
      color: inherit;
      text-decoration: none;
    }
    .parents-cta span {
      flex: 1;
    }
    .parents-cta mat-icon:first-child {
      color: var(--nk-gold-ink);
    }
    .foot {
      font-size: 0.85rem;
      color: var(--nk-ink-soft);
    }
    .foot a {
      color: inherit;
    }
  `,
})
export class Landing {
  /** Polls opened on this device (no Firebase needed). */
  protected readonly recent = readRecentPolls().slice(0, 3);
  private readonly router = inject(Router);
  protected readonly link = signal('');
  protected readonly error = signal('');

  protected open(): void {
    const value = this.link().trim();
    const match = value.match(/\/p\/([A-Za-z0-9_-]{6,})/) ?? value.match(/^([A-Za-z0-9_-]{15,})$/);
    if (!match) {
      this.error.set('That doesn’t look like a poll link. It should contain “/p/…”.');
      return;
    }
    this.error.set('');
    void this.router.navigate(['/p', match[1]]);
  }
}
