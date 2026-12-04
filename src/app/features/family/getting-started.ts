import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { AdminStore } from '../admin/admin-store';
import { Workspace } from '../admin/workspace';

interface Step {
  label: string;
  done: boolean;
  link: string;
}

/** Family overview checklist: profile → approved → baby → poll → shared → reveal. Hidden once complete. */
@Component({
  selector: 'app-getting-started',
  imports: [RouterLink, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (steps(); as list) {
      @if (doneCount() < list.length) {
        <section class="nk-card gs" aria-labelledby="gs-h">
          <div class="row">
            <h2 id="gs-h">Getting started</h2>
            <span class="muted small">{{ doneCount() }} of {{ list.length }} done</span>
          </div>
          <div class="bar" role="progressbar" [attr.aria-valuenow]="doneCount()" aria-valuemin="0" [attr.aria-valuemax]="list.length">
            <span [style.width.%]="(doneCount() / list.length) * 100"></span>
          </div>
          <ol>
            @for (s of list; track s.label) {
              <li [class.done]="s.done">
                <mat-icon>{{ s.done ? 'check_circle' : 'radio_button_unchecked' }}</mat-icon>
                @if (s.done) {
                  <span>{{ s.label }}</span>
                } @else {
                  <a [routerLink]="s.link">{{ s.label }}</a>
                }
              </li>
            }
          </ol>
        </section>
      }
    }
  `,
  styles: `
    .gs {
      margin-bottom: 20px;
    }
    h2 {
      margin: 0;
      flex: 1;
    }
    .bar {
      height: 6px;
      border-radius: 3px;
      background: var(--nk-surface-2);
      margin: 12px 0;
      overflow: hidden;
    }
    .bar span {
      display: block;
      height: 100%;
      background: var(--nk-marigold);
      transition: width 400ms ease;
    }
    ol {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 8px;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr));
    }
    li {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    li mat-icon {
      flex: none;
      color: var(--nk-ink-soft);
    }
    li.done mat-icon {
      color: var(--nk-sage-deep);
    }
    li.done span {
      color: var(--nk-ink-soft);
    }
  `,
})
export class GettingStarted {
  private readonly ws = inject(Workspace);
  private readonly store = inject(AdminStore);

  protected readonly steps = computed<Step[] | null>(() => {
    const c = this.ws.couple();
    const polls = this.store.polls();
    if (!c || polls === undefined) return null;
    const list = polls ?? [];
    return [
      { label: 'Create your family profile', done: true, link: '/family/profile' },
      { label: 'Get approved by the Naamkaran team', done: c.approvalStatus === 'approved', link: '/family/profile' },
      { label: 'Add your baby', done: c.babyCount > 0, link: '/family/babies' },
      { label: 'Create a naming poll', done: list.length > 0, link: '/family/babies' },
      { label: 'Open the poll and share the link', done: list.some((p) => p.status !== 'draft'), link: '/family/polls' },
      { label: 'Schedule the name reveal', done: list.some((p) => p.revealStatus !== 'none'), link: '/family/polls' },
    ];
  });
  protected readonly doneCount = computed(() => (this.steps() ?? []).filter((s) => s.done).length);
}
