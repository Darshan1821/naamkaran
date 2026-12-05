import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { catchError, distinctUntilChanged, of, switchMap } from 'rxjs';
import { Poll, PollName } from '../../../core/models/poll.model';
import { relationShort } from '../../../core/models/relation.model';
import { countReactions, NameComment, REACTION_EMOJI, REACTION_LABELS, REACTIONS, totalReactions } from '../../../core/models/talk.model';
import { TalkService } from '../../../core/services/talk.service';
import { ToastService } from '../../../core/services/toast.service';
import { formatDateTime } from '../../../core/utils/date-utils';
import { ConfirmService } from '../../../shared/components/confirm-dialog/confirm-dialog';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';

/** Family (Results tab): reactions per name and every comment, with hide / show / delete. */
@Component({
  selector: 'app-poll-talk',
  imports: [MatButtonModule, MatIconModule, MatTooltipModule, Skeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="nk-card pt" aria-labelledby="pt-h">
      <h2 id="pt-h">Reactions &amp; comments</h2>
      <p class="muted small pt-intro">
        What people who voted said about each name. Comments show to other voters straight away; hide or delete any you'd
        rather not show. Reactions and comments never change the votes.
      </p>
      @if (reactions() === undefined || comments() === undefined) {
        <app-skeleton variant="rows" [count]="3" />
      } @else if (!rows().length) {
        <p class="muted small">No reactions or comments yet. Voters see them on the thank-you page after voting.</p>
      } @else {
        <ul class="pt-list">
          @for (r of rows(); track r.name.id) {
            <li class="pt-row">
              <div class="pt-name">
                <strong class="name-display">{{ r.name.name }}</strong>
                <span class="pt-counts">
                  @for (k of keys; track k) {
                    @if (r.counts[k]) {
                      <span class="pt-count" [matTooltip]="labels[k]" [attr.aria-label]="labels[k] + ': ' + r.counts[k]">{{ emoji[k] }} {{ r.counts[k] }}</span>
                    }
                  }
                </span>
              </div>
              @for (c of r.comments; track c.id) {
                <div class="pt-c" [class.hidden]="c.status === 'hidden'">
                  <p>
                    <strong>{{ c.name }}</strong>
                    @if (c.relation) { <span class="tag tag-relation">{{ short(c.relation) }}</span> }
                    {{ c.text }}
                    <span class="muted small">· {{ fmt(c.createdAt) }}@if (c.status === 'hidden') { · Hidden }</span>
                  </p>
                  @if (!readonly()) {
                    <button
                      mat-icon-button
                      type="button"
                      (click)="toggleHidden(c)"
                      [matTooltip]="c.status === 'hidden' ? 'Show' : 'Hide'"
                      [attr.aria-label]="c.status === 'hidden' ? 'Show comment' : 'Hide comment'"
                    >
                      <mat-icon>{{ c.status === 'hidden' ? 'visibility' : 'visibility_off' }}</mat-icon>
                    </button>
                    <button mat-icon-button type="button" (click)="remove(c)" matTooltip="Delete" aria-label="Delete comment">
                      <mat-icon>delete_outline</mat-icon>
                    </button>
                  }
                </div>
              }
            </li>
          }
        </ul>
      }
    </section>
  `,
  styles: `
    .pt h2 {
      margin: 0 0 4px;
    }
    .pt-intro {
      margin: 0 0 12px;
    }
    .pt-list {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .pt-row {
      padding: 10px 0;
      border-top: 1px solid var(--nk-line);
    }
    .pt-name {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 12px;
      font-size: 1.05rem;
    }
    .pt-counts {
      display: inline-flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .pt-count {
      padding: 2px 8px;
      border-radius: 999px;
      background: color-mix(in srgb, var(--nk-marigold) 16%, transparent);
      font-size: 0.9rem;
    }
    .pt-c {
      display: flex;
      align-items: flex-start;
      gap: 2px;
    }
    .pt-c p {
      flex: 1;
      margin: 6px 0;
      overflow-wrap: anywhere;
    }
    .pt-c.hidden p {
      opacity: 0.6;
    }
  `,
})
export class PollTalk {
  readonly poll = input.required<Poll>();
  readonly names = input.required<PollName[]>();
  readonly readonly = input(false);

  private readonly talk = inject(TalkService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly keys = REACTIONS;
  protected readonly emoji = REACTION_EMOJI;
  protected readonly labels = REACTION_LABELS;
  protected readonly short = relationShort;
  protected readonly fmt = formatDateTime;

  private readonly pollId = computed(() => this.poll().id);
  protected readonly reactions = toSignal(
    toObservable(this.pollId).pipe(
      distinctUntilChanged(),
      switchMap((id) => this.talk.reactions$(id).pipe(catchError(() => of([])))),
    ),
    { initialValue: undefined },
  );
  protected readonly comments = toSignal(
    toObservable(this.pollId).pipe(
      distinctUntilChanged(),
      switchMap((id) => this.talk.comments$(id, true).pipe(catchError(() => of([] as NameComment[])))),
    ),
    { initialValue: undefined },
  );

  /** Names with any activity, most reactions + comments first. */
  protected readonly rows = computed(() => {
    const counts = countReactions(this.reactions() ?? []);
    const byName = new Map<string, NameComment[]>();
    for (const c of this.comments() ?? []) byName.set(c.nameId, [...(byName.get(c.nameId) ?? []), c]);
    return this.names()
      .map((name) => ({ name, counts: counts.get(name.id) ?? {}, comments: byName.get(name.id) ?? [] }))
      .map((r) => ({ ...r, score: totalReactions(r.counts) + r.comments.length }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score);
  });

  protected async toggleHidden(c: NameComment): Promise<void> {
    try {
      await this.talk.setCommentStatus(this.poll().id, c, c.status === 'hidden' ? 'visible' : 'hidden');
      this.toast.success(c.status === 'hidden' ? 'Comment shown again' : 'Comment hidden from voters');
    } catch (err) {
      this.toast.error(err);
    }
  }

  protected async remove(c: NameComment): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Delete this comment?',
      message: `${c.name}'s comment will be deleted for everyone.`,
      confirmText: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      await this.talk.removeComment(this.poll().id, c, true);
      this.toast.success('Comment deleted');
    } catch (err) {
      this.toast.error(err);
    }
  }
}
