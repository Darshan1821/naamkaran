import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import {
  Feedback,
  FEEDBACK_STATUS_LABELS,
  FEEDBACK_TYPE_INFO,
  FEEDBACK_TYPES,
  FeedbackStatus,
  FeedbackType,
} from '../../../core/models/feedback.model';
import { FeedbackService } from '../../../core/services/feedback.service';
import { ToastService } from '../../../core/services/toast.service';
import { formatDateTime } from '../../../core/utils/date-utils';
import { ConfirmService } from '../../../shared/components/confirm-dialog/confirm-dialog';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';
import { RelativeTimePipe } from '../../../shared/pipes/relative-time.pipe';
import { AdminStore } from '../admin-store';

type View = 'open' | 'done' | 'all';
const VIEW_LABELS: Readonly<Record<View, string>> = { open: 'To look at', done: 'Done', all: 'All' };

/** Admin inbox for feedback, ideas and bug reports sent from account menus. */
@Component({
  selector: 'app-feedback-page',
  imports: [RouterLink, MatButtonModule, MatChipsModule, MatIconModule, MatTooltipModule, EmptyState, PageHeader, Skeleton, RelativeTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <app-page-header title="Feedback" subtitle="Feedback, ideas and bug reports from families and voters" eyebrow="Inbox" />

      <div class="filters">
        <mat-chip-listbox aria-label="Filter by status" [value]="view()" (change)="view.set($event.value ?? 'open')">
          @for (v of views; track v) {
            <mat-chip-option [value]="v">{{ viewLabels[v] }} ({{ counts()[v] }})</mat-chip-option>
          }
        </mat-chip-listbox>
        <mat-chip-listbox aria-label="Filter by type" [value]="type()" (change)="type.set($event.value ?? null)">
          @for (t of types; track t) {
            <mat-chip-option [value]="t"><mat-icon matChipAvatar>{{ info[t].icon }}</mat-icon>{{ info[t].label }}</mat-chip-option>
          }
        </mat-chip-listbox>
      </div>

      @if (store.feedback() === undefined) {
        <app-skeleton variant="cards" [count]="3" />
      } @else if (store.feedback() === null) {
        <app-empty-state icon="cloud_off" title="Couldn't load feedback" message="Deploy the latest Firestore rules, then reload this page." />
      } @else if (rows().length === 0) {
        <app-empty-state icon="inbox" title="Nothing here" [message]="view() === 'open' ? 'You\\'re all caught up.' : 'No messages match these filters.'" />
      } @else {
        <ul class="list">
          @for (f of rows(); track f.id) {
            <li class="nk-card item" [class.is-new]="f.status === 'new'">
              <div class="head">
                <span class="type-tag" [attr.data-type]="f.type"><mat-icon aria-hidden="true">{{ info[f.type].icon }}</mat-icon>{{ info[f.type].label }}</span>
                <span class="tag status" [attr.data-status]="f.status">{{ statusLabels[f.status] }}</span>
                <span class="spacer"></span>
                <span class="muted small" [title]="fmt(f.createdAt)">{{ f.createdAt | relativeTime }}</span>
              </div>
              <p class="message">{{ f.message }}</p>
              <div class="meta small muted">
                <span class="mi"><mat-icon aria-hidden="true">person</mat-icon><span>{{ f.name || 'No name' }} · <a [href]="'mailto:' + f.email">{{ f.email }}</a></span></span>
                <span class="mi">
                  <mat-icon aria-hidden="true">{{ f.context === 'family' ? 'family_restroom' : 'how_to_vote' }}</mat-icon>
                  <span>
                    {{ f.context === 'family' ? 'Family portal' : 'Voter' }}
                    @if (f.coupleId) { · <a [routerLink]="['/admin/couples', f.coupleId]">open family</a> }
                  </span>
                </span>
                @if (f.page) {
                  <span class="mi"><mat-icon aria-hidden="true">link</mat-icon><span class="wrap">{{ f.page }}</span></span>
                }
                @if (f.userAgent) {
                  <span class="mi" [matTooltip]="f.userAgent"><mat-icon aria-hidden="true">devices</mat-icon><span>{{ device(f.userAgent) }}</span></span>
                }
              </div>
              <div class="actions">
                @if (f.status !== 'done') {
                  <button mat-flat-button (click)="set(f, 'done')"><mat-icon>check</mat-icon> Mark done</button>
                  @if (f.status === 'new') {
                    <button mat-stroked-button (click)="set(f, 'seen')"><mat-icon>visibility</mat-icon> Mark seen</button>
                  }
                } @else {
                  <button mat-stroked-button (click)="set(f, 'seen')"><mat-icon>undo</mat-icon> Reopen</button>
                }
                <a mat-button [href]="reply(f)"><mat-icon>reply</mat-icon> Reply</a>
                <span class="spacer"></span>
                <button mat-icon-button class="danger" (click)="remove(f)" matTooltip="Delete" aria-label="Delete this message"><mat-icon>delete</mat-icon></button>
              </div>
            </li>
          }
        </ul>
      }
    </div>
  `,
  styles: `
    .filters {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 16px;
      margin-bottom: 16px;
    }
    .list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 12px;
    }
    .item.is-new {
      border-left: 4px solid var(--nk-marigold);
    }
    .head,
    .actions {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }
    .spacer {
      flex: 1;
    }
    .type-tag {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-weight: 700;
    }
    .type-tag mat-icon {
      color: var(--nk-gold-text);
    }
    .type-tag[data-type='bug'] mat-icon {
      color: var(--nk-rose-deep, #c2416c);
    }
    .status[data-status='done'] {
      opacity: 0.75;
    }
    .message {
      margin: 10px 0;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      line-height: 1.55;
    }
    .meta {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 16px;
      margin-bottom: 8px;
    }
    .mi {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      min-width: 0;
    }
    .mi mat-icon {
      flex: none;
      width: 16px;
      height: 16px;
      font-size: 16px;
    }
    .wrap {
      overflow-wrap: anywhere;
    }
    .danger {
      color: var(--mat-sys-error);
    }
  `,
})
export class FeedbackPage {
  protected readonly store = inject(AdminStore);
  private readonly feedback = inject(FeedbackService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly views: readonly View[] = ['open', 'done', 'all'];
  protected readonly viewLabels = VIEW_LABELS;
  protected readonly types = FEEDBACK_TYPES;
  protected readonly info = FEEDBACK_TYPE_INFO;
  protected readonly statusLabels = FEEDBACK_STATUS_LABELS;
  protected readonly fmt = formatDateTime;

  protected readonly view = signal<View>('open');
  protected readonly type = signal<FeedbackType | null>(null);

  private readonly all = computed(() => this.store.feedback() ?? []);
  protected readonly counts = computed(() => {
    const list = this.all();
    const done = list.filter((f) => f.status === 'done').length;
    return { open: list.length - done, done, all: list.length };
  });
  protected readonly rows = computed(() =>
    this.all().filter(
      (f) =>
        (this.view() === 'all' || (this.view() === 'done') === (f.status === 'done')) &&
        (!this.type() || f.type === this.type()),
    ),
  );

  protected async set(f: Feedback, status: FeedbackStatus): Promise<void> {
    try {
      await this.feedback.setStatus(f.id, status);
    } catch (err) {
      this.toast.error(err);
    }
  }

  protected async remove(f: Feedback): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Delete this message?',
      message: 'It will be removed from the inbox for good.',
      confirmText: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      await this.feedback.remove(f.id);
      this.toast.success('Deleted');
    } catch (err) {
      this.toast.error(err);
    }
  }

  protected reply(f: Feedback): string {
    const subject = `Re: your ${FEEDBACK_TYPE_INFO[f.type].label.toLowerCase()} on Naamkaran`;
    return `mailto:${f.email}?subject=${encodeURIComponent(subject)}`;
  }

  /** "Chrome on macOS" style summary of a user agent. */
  protected device(ua: string): string {
    const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
    const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '';
    return os ? `${browser} on ${os}` : browser;
  }
}
