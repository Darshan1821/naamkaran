import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { AdminStore } from '../admin/admin-store';
import { Workspace } from '../admin/workspace';

interface Step {
  label: string;
  done: boolean;
  /** Where to act on it. Steps without a link are waiting on someone else. */
  link?: string;
  /** Shown instead of a link when the step can't be acted on yet. */
  status?: string;
  /** Button text when this is the next step (defaults to the label). */
  action?: string;
}

/** Family overview checklist: profile → approved → baby → poll → shared → reveal. Hidden once complete. */
@Component({
  selector: 'app-getting-started',
  imports: [RouterLink, MatButtonModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (steps() === null) {
      <div class="nk-card gs" aria-busy="true" aria-label="Loading checklist">
        <span class="skeleton" style="width: 40%; height: 24px"></span>
        <span class="skeleton" style="height: 6px; margin: 16px 0"></span>
        <span class="skeleton" style="width: 70%; height: 16px"></span>
      </div>
    }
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
              <li [class.done]="s.done" [class.next]="s === next()" [class.waiting]="!s.done && !s.link">
                <mat-icon aria-hidden="true">{{ s.done ? 'check_circle' : !s.link ? 'hourglass_top' : 'radio_button_unchecked' }}</mat-icon>
                <span class="text">
                  <span>{{ s.label }}</span>
                  @if (!s.done && s.status) {
                    <span class="muted small">{{ s.status }}</span>
                  }
                </span>
                <span class="visually-hidden">{{ s.done ? '(done)' : '' }}</span>
              </li>
            }
          </ol>
          @if (next(); as n) {
            <div class="next-row">
              <a mat-flat-button [routerLink]="n.link">{{ n.action ?? n.label }} <mat-icon iconPositionEnd>arrow_forward</mat-icon></a>
              <a mat-button routerLink="/family/how-to"><mat-icon>smart_display</mat-icon> How-to videos</a>
            </div>
          }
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
      align-items: flex-start;
      gap: 8px;
    }
    li .text {
      display: flex;
      flex-direction: column;
      padding-top: 1px;
    }
    li mat-icon {
      flex: none;
      color: var(--nk-ink-soft);
    }
    li.done mat-icon {
      color: var(--nk-sage-deep);
    }
    li.done .text {
      color: var(--nk-ink-soft);
    }
    li.next {
      font-weight: 600;
    }
    li.next mat-icon,
    li.waiting mat-icon {
      color: var(--nk-gold-ink);
    }
    .next-row {
      margin-top: 16px;
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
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
      {
        label: 'Get approved by the Naamkaran team',
        done: c.approvalStatus === 'approved',
        ...(c.approvalStatus === 'rejected'
          ? { link: '/family/profile', status: 'Changes requested: update your profile and resubmit', action: 'Update your profile' }
          : c.approvalStatus === 'suspended'
            ? { status: 'Your family is paused. The Naamkaran team will be in touch.' }
            : { status: 'Waiting for review, usually within a day' }),
      },
      { label: 'Add your baby', done: c.babyCount > 0, link: '/family/babies' },
      { label: 'Create a naming poll', done: list.length > 0, link: '/family/babies' },
      { label: 'Open the poll and share the link', done: list.some((p) => p.status !== 'draft'), link: '/family/polls' },
      { label: 'Schedule the name reveal', done: list.some((p) => p.revealStatus !== 'none'), link: '/family/polls' },
    ];
  });
  /** The first step the family can act on now: shown as the main button. */
  protected readonly next = computed(() => {
    const first = (this.steps() ?? []).find((s) => !s.done);
    return first?.link ? first : null;
  });
  protected readonly doneCount = computed(() => (this.steps() ?? []).filter((s) => s.done).length);
}
