import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { Blessing, BlessingStatus, MAX_FEATURED } from '../../../core/models/keepsake.model';
import { BLESSINGS_MODE_LABELS, Poll } from '../../../core/models/poll.model';
import { relationShort } from '../../../core/models/relation.model';
import { KeepsakeService } from '../../../core/services/keepsake.service';
import { ToastService } from '../../../core/services/toast.service';
import { formatDateTime } from '../../../core/utils/date-utils';
import { ConfirmService } from '../../../shared/components/confirm-dialog/confirm-dialog';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';

type Filter = BlessingStatus | 'all';

/** Family: blessings guests left on the reveal page. Show, hide, pin to the certificate, delete. */
@Component({
  selector: 'app-poll-blessings-tab',
  imports: [MatButtonModule, MatChipsModule, MatIconModule, MatTooltipModule, RouterLink, EmptyState, Skeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bt-head">
      <p class="muted small grow">
        Blessings wall: <strong>{{ modeLabel() }}</strong>.
        @if (poll().revealStyle.blessings === 'off') {
          Turn it on in the <a [routerLink]="[]" [queryParams]="{ tab: 'reveal' }" queryParamsHandling="merge">Reveal tab</a>.
        } @else {
          Guests write on the reveal page after the name is out. Pin up to {{ maxFeatured }} favourites to the naming certificate.
        }
      </p>
      <a mat-stroked-button [href]="'/p/' + poll().id + '/certificate'" target="_blank" rel="noopener">
        <mat-icon>workspace_premium</mat-icon> Naming certificate
      </a>
    </div>

    @if (blessings() === undefined) {
      <app-skeleton variant="rows" [count]="4" />
    } @else if (!blessings()?.length) {
      <app-empty-state
        icon="volunteer_activism"
        title="No blessings yet"
        [message]="poll().revealStatus === 'none' ? 'Guests can leave a wish for the baby on the reveal page, after the name is out.' : 'Share the reveal link. Wishes from family and friends appear here.'"
      />
    } @else {
      <mat-chip-listbox aria-label="Filter blessings" [value]="filter()" (change)="filter.set($event.value ?? 'all')" class="bt-filter">
        <mat-chip-option value="all">All ({{ blessings()?.length }})</mat-chip-option>
        <mat-chip-option value="pending">Waiting ({{ count('pending') }})</mat-chip-option>
        <mat-chip-option value="approved">Shown ({{ count('approved') }})</mat-chip-option>
        <mat-chip-option value="hidden">Hidden ({{ count('hidden') }})</mat-chip-option>
      </mat-chip-listbox>

      <ul class="bt-list">
        @for (b of filtered(); track b.uid) {
          <li class="nk-card bt-item" [class.pending]="b.status === 'pending'">
            <p class="bt-text">“{{ b.text }}”</p>
            <div class="bt-meta">
              <strong>{{ b.name }}</strong>
              @if (b.relation) { <span class="tag tag-relation">{{ short(b.relation) }}</span> }
              <span [class]="'status-chip ' + chip(b.status)">{{ label(b.status) }}</span>
              @if (b.featured) { <span class="tag tag-match"><mat-icon class="tiny">push_pin</mat-icon> On the certificate</span> }
              <span class="muted small">{{ fmt(b.updatedAt ?? b.createdAt) }}</span>
            </div>
            @if (!readonly()) {
              <div class="bt-actions">
                @if (b.status !== 'approved') {
                  <button mat-flat-button type="button" (click)="setStatus(b, 'approved')"><mat-icon>visibility</mat-icon> Show</button>
                }
                @if (b.status !== 'hidden') {
                  <button mat-stroked-button type="button" (click)="setStatus(b, 'hidden')"><mat-icon>visibility_off</mat-icon> Hide</button>
                }
                <button
                  mat-button
                  type="button"
                  (click)="pin(b)"
                  [disabled]="!b.featured && featuredCount() >= maxFeatured"
                  [matTooltip]="!b.featured && featuredCount() >= maxFeatured ? 'Up to ' + maxFeatured + ' on the certificate' : ''"
                >
                  <mat-icon>{{ b.featured ? 'keep_off' : 'push_pin' }}</mat-icon> {{ b.featured ? 'Unpin' : 'Pin to certificate' }}
                </button>
                <span class="grow"></span>
                <button mat-icon-button type="button" (click)="remove(b)" matTooltip="Delete" aria-label="Delete blessing"><mat-icon>delete</mat-icon></button>
              </div>
            }
          </li>
        } @empty {
          <li class="muted small">Nothing here.</li>
        }
      </ul>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .bt-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 16px;
    }
    .bt-head p {
      margin: 0;
    }
    .grow {
      flex: 1 1 240px;
    }
    .bt-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 12px;
    }
    .bt-item.pending {
      border-color: color-mix(in srgb, var(--nk-marigold) 60%, transparent);
    }
    .bt-text {
      margin: 0 0 8px;
      font-family: var(--nk-font-display);
      font-style: italic;
      font-size: 1.05rem;
      line-height: 1.5;
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
    .bt-meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 10px;
    }
    .bt-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      margin-top: 10px;
    }
    .tiny {
      font-size: 14px;
      width: 14px;
      height: 14px;
      vertical-align: -2px;
    }
  `,
})
export class PollBlessingsTab {
  readonly poll = input.required<Poll>();
  readonly blessings = input.required<Blessing[] | null | undefined>();
  readonly readonly = input(false);

  private readonly keepsake = inject(KeepsakeService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly short = relationShort;
  protected readonly fmt = formatDateTime;
  protected readonly maxFeatured = MAX_FEATURED;
  protected readonly filter = signal<Filter>('all');

  protected readonly modeLabel = computed(() => BLESSINGS_MODE_LABELS[this.poll().revealStyle.blessings]);
  protected readonly featuredCount = computed(() => (this.blessings() ?? []).filter((b) => b.featured).length);
  protected readonly filtered = computed(() => {
    const f = this.filter();
    const list = this.blessings() ?? [];
    // Waiting ones first, so nothing is missed.
    const sorted = [...list].sort((a, b) => Number(b.status === 'pending') - Number(a.status === 'pending'));
    return f === 'all' ? sorted : sorted.filter((b) => b.status === f);
  });

  protected count(s: BlessingStatus): number {
    return (this.blessings() ?? []).filter((b) => b.status === s).length;
  }

  protected label(s: BlessingStatus): string {
    return s === 'pending' ? 'Waiting' : s === 'approved' ? 'Shown' : 'Hidden';
  }

  protected chip(s: BlessingStatus): string {
    return s === 'pending' ? 'draft' : s === 'approved' ? 'open' : 'closed';
  }

  protected async setStatus(b: Blessing, status: BlessingStatus): Promise<void> {
    try {
      await this.keepsake.setBlessingStatus(this.poll().id, b.uid, status);
      this.toast.success(status === 'approved' ? 'Shown on the wall' : 'Hidden from the wall');
    } catch (err) {
      this.toast.error(err);
    }
  }

  protected async pin(b: Blessing): Promise<void> {
    try {
      await this.keepsake.setFeatured(this.poll().id, b.uid, !b.featured);
      this.toast.success(b.featured ? 'Removed from the certificate' : 'Pinned to the naming certificate');
    } catch (err) {
      this.toast.error(err);
    }
  }

  protected async remove(b: Blessing): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Delete this blessing?',
      message: `${b.name}'s wish will be deleted. They can write a new one.`,
      confirmText: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      await this.keepsake.removeBlessing(this.poll().id, b.uid);
      this.toast.success('Blessing deleted');
    } catch (err) {
      this.toast.error(err);
    }
  }
}
