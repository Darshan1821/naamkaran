import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TPipe } from '../../../core/i18n/t.pipe';
import { MatIconModule } from '@angular/material/icon';
import { relationShort } from '../../../core/models/relation.model';
import { PollerContext } from '../poller-context';

const SHOWN = 24;

/** Public "who voted" list: only voters who chose to appear, names and relations only (never picks). */
@Component({
  selector: 'app-who-voted',
  imports: [TPipe, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (ctx.poll()?.display?.showWhoVoted && list().length) {
      <section class="nk-card who-voted" aria-labelledby="wv-h">
        <h2 id="wv-h"><mat-icon aria-hidden="true">groups</mat-icon> {{ 'Who has voted' | t }}</h2>
        <ul>
          @for (v of shown(); track v.uid) {
            <li>
              <span class="wv-name">{{ v.name }}</span>
              @if (v.relation) {
                <span class="tag tag-relation">{{ short(v.relation) | t }}</span>
              }
            </li>
          }
        </ul>
        @if (more()) {
          <p class="muted small">{{ 'and {n} more' | t: { n: more() } }}</p>
        }
        <p class="muted small wv-note">{{ 'Only people who chose to be listed. Nobody can see who picked which name.' | t }}</p>
      </section>
    }
  `,
  styles: `
    .who-voted h2 {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0 0 10px;
      font-size: 1.2rem;
    }
    .who-voted h2 mat-icon {
      color: var(--nk-gold-text);
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    li {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 6px 4px 12px;
      border-radius: 999px;
      background: var(--nk-surface-2);
      min-height: 32px;
    }
    li:not(:has(.tag)) {
      padding-right: 12px;
    }
    .wv-name {
      font-weight: 600;
    }
    .wv-note {
      margin: 10px 0 0;
    }
  `,
})
export class WhoVoted {
  protected readonly ctx = inject(PollerContext);
  protected readonly short = relationShort;
  protected readonly list = this.ctx.listedVoters;
  protected readonly shown = computed(() => this.list().slice(0, SHOWN));
  protected readonly more = computed(() => Math.max(0, this.list().length - SHOWN));
}
