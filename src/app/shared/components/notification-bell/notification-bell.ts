import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router } from '@angular/router';
import { catchError, of, switchMap } from 'rxjs';
import { AppNotification, NotificationType } from '../../../core/models/family.model';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationsService } from '../../../core/services/notifications.service';
import { ToastService } from '../../../core/services/toast.service';
import { RelativeTimePipe } from '../../pipes/relative-time.pipe';

/** A live "to do" item computed by the page (e.g. pending suggestions), shown above stored notifications. */
export interface BellTask {
  icon: string;
  label: string;
  count: number;
  link: string;
  /** A reminder rather than a count (e.g. "closes in 5 h"): no number pill. */
  hideCount?: boolean;
  /** Called when the task is opened (e.g. mark new votes as seen). */
  onOpen?: () => void;
}

const ICONS: Readonly<Record<NotificationType, string>> = {
  'couple-approved': 'verified',
  'couple-rejected': 'edit_note',
  'couple-suspended': 'block',
  'couple-reinstated': 'restart_alt',
  'partner-joined': 'group_add',
  info: 'info',
};

@Component({
  selector: 'app-notification-bell',
  imports: [MatButtonModule, MatIconModule, MatMenuModule, MatDividerModule, MatTooltipModule, RelativeTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button mat-icon-button [matMenuTriggerFor]="menu" matTooltip="Notifications" [attr.aria-label]="ariaLabel()">
      <mat-icon>{{ total() ? 'notifications_active' : 'notifications' }}</mat-icon>
      @if (total()) {
        <span class="dot" aria-hidden="true">{{ total() > 9 ? '9+' : total() }}</span>
      }
    </button>
    <mat-menu #menu="matMenu" xPosition="before" class="bell-menu">
      <div class="head" (click)="$event.stopPropagation()" (keydown)="$event.stopPropagation()" role="presentation">
        <strong>Notifications</strong>
        @if (unread().length) {
          <button mat-button (click)="markAll()">Mark all read</button>
        }
      </div>
      @for (t of tasks(); track t.label) {
        @if (t.count > 0) {
          <button mat-menu-item (click)="openTask(t)">
            <mat-icon>{{ t.icon }}</mat-icon>
            <span>{{ t.label }}@if (!t.hideCount) { <span class="pill">{{ t.count }}</span>}</span>
          </button>
        }
      }
      @if (hasTasks() && items().length) {
        <mat-divider />
      }
      @for (n of items(); track n.id) {
        <button mat-menu-item class="item" [class.unread]="!n.read" (click)="open(n)">
          <mat-icon>{{ icons[n.type] }}</mat-icon>
          <span class="text">
            <span class="title">{{ n.title }}</span>
            <span class="body">{{ n.body }}</span>
            <span class="when">{{ n.createdAt | relativeTime }}</span>
          </span>
        </button>
      } @empty {
        @if (!hasTasks()) {
          <p class="empty">You're all caught up.</p>
        }
      }
    </mat-menu>
  `,
  styles: `
    :host {
      position: relative;
      display: inline-flex;
      align-items: center;
    }
    .dot {
      position: absolute;
      top: 0;
      right: -2px;
      z-index: 2;
      min-width: 20px;
      height: 20px;
      padding: 0 5px;
      box-sizing: border-box;
      border-radius: 10px;
      border: 2px solid var(--nk-bg);
      background: #b4505f;
      color: #fff;
      font-family: var(--nk-font-body);
      font-size: 0.7rem;
      font-weight: 700;
      line-height: 16px;
      text-align: center;
      pointer-events: none;
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 4px 8px 4px 16px;
      min-width: 300px;
    }
    .pill {
      display: inline-grid;
      place-items: center;
      min-width: 22px;
      height: 22px;
      margin-left: 8px;
      padding: 0 6px;
      box-sizing: border-box;
      border-radius: 11px;
      background: #b4505f;
      color: #fff;
      font-size: 0.75rem;
      font-weight: 700;
      line-height: 1;
      vertical-align: middle;
    }
    .item {
      height: auto;
      min-height: 64px;
      max-width: 360px;
      padding-block: 8px;
    }
    .item.unread {
      background: color-mix(in srgb, var(--nk-marigold) 12%, transparent);
    }
    .text {
      display: flex;
      flex-direction: column;
      white-space: normal;
      line-height: 1.3;
    }
    .title {
      font-weight: 600;
    }
    .body,
    .when {
      font-size: 0.8rem;
      color: var(--nk-ink-soft);
    }
    .empty {
      margin: 8px 16px 12px;
      color: var(--nk-ink-soft);
    }
  `,
})
export class NotificationBell {
  readonly tasks = input<readonly BellTask[]>([]);

  private readonly auth = inject(AuthService);
  private readonly svc = inject(NotificationsService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  protected readonly icons = ICONS;

  private readonly uid = computed(() => this.auth.user()?.uid ?? null);
  protected readonly items = toSignal(
    toObservable(this.uid).pipe(
      switchMap((uid) => (uid ? this.svc.items$(uid).pipe(catchError(() => of([] as AppNotification[]))) : of([]))),
    ),
    { initialValue: [] as AppNotification[] },
  );
  protected readonly unread = computed(() => this.items().filter((n) => !n.read));
  protected readonly hasTasks = computed(() => this.tasks().some((t) => t.count > 0));
  protected readonly total = computed(() => this.unread().length + this.tasks().reduce((s, t) => s + t.count, 0));
  protected readonly ariaLabel = computed(() => (this.total() ? `Notifications, ${this.total()} new` : 'Notifications'));

  protected openTask(t: BellTask): void {
    t.onOpen?.();
    void this.router.navigateByUrl(t.link);
  }

  protected async open(n: AppNotification): Promise<void> {
    const uid = this.uid();
    if (uid && !n.read) void this.svc.markRead(uid, n.id).catch((err: unknown) => console.warn(err));
    await this.router.navigateByUrl(n.link);
  }

  protected async markAll(): Promise<void> {
    const uid = this.uid();
    if (!uid) return;
    try {
      await this.svc.markAllRead(
        uid,
        this.unread().map((n) => n.id),
      );
    } catch (err) {
      this.toast.error(err);
    }
  }
}
