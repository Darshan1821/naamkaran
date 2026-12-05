import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { catchError, distinctUntilChanged, of, switchMap } from 'rxjs';
import { TPipe } from '../../../core/i18n/t.pipe';
import { relationShort } from '../../../core/models/relation.model';
import {
  COMMENT_MAX,
  countReactions,
  NameComment,
  NameReactions,
  REACTION_EMOJI,
  REACTION_LABELS,
  ReactionKey,
  REACTIONS,
  totalReactions,
} from '../../../core/models/talk.model';
import { PrefsSync } from '../../../core/services/prefs-sync.service';
import { TalkService } from '../../../core/services/talk.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmService } from '../../../shared/components/confirm-dialog/confirm-dialog';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';
import { PollerContext } from '../poller-context';

/**
 * B5: reactions and short comments on each name, for people who voted (the family turns it on per
 * poll). Shows the voter's picks and names with activity first; the rest on request.
 */
@Component({
  selector: 'app-name-talk',
  imports: [TPipe, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, Skeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (enabled()) {
      <section class="nk-card talk" aria-labelledby="talk-h">
        <h2 id="talk-h"><mat-icon aria-hidden="true">forum</mat-icon> {{ 'What the family thinks' | t }}</h2>
        <p class="muted small intro">{{ 'React to the names and leave a short note. Only people who voted and {family} see this.' | t: { family: ctx.coupleName() } }}</p>
        @if (reactions() === undefined || comments() === undefined) {
          <app-skeleton variant="rows" [count]="3" />
        } @else if (reactions() === null || comments() === null) {
          <p class="muted small">{{ "Reactions aren't available right now. Please try again later." | t }}</p>
        } @else {
          <ul class="talk-list">
            @for (n of rows(); track n.id) {
              <li class="talk-row">
                <div class="talk-name">
                  <strong class="name-display">{{ n.name }}</strong>
                  @if (picks().has(n.id)) { <span class="tag tag-match">{{ 'Your pick' | t }}</span> }
                  <button
                    type="button"
                    class="react talk-open"
                    [class.on]="open() === n.id"
                    [attr.aria-expanded]="open() === n.id"
                    [attr.aria-controls]="'tc-' + n.id"
                    [attr.aria-label]="'Comments on {name}' | t: { name: n.name }"
                    (click)="toggle(n.id)"
                  >
                    <mat-icon aria-hidden="true">chat_bubble_outline</mat-icon>
                    <span class="cnt" aria-hidden="true">{{ byName().get(n.id)?.length ?? 0 }}</span>
                  </button>
                </div>
                <div class="talk-reacts" role="group" [attr.aria-label]="'Reactions to {name}' | t: { name: n.name }">
                  @for (k of keys; track k) {
                    <button
                      type="button"
                      class="react"
                      [class.on]="mine()[n.id] === k"
                      [attr.aria-pressed]="mine()[n.id] === k"
                      [attr.aria-label]="(labels[k] | t) + ' · ' + (counts().get(n.id)?.[k] ?? 0)"
                      [title]="labels[k] | t"
                      (click)="react(n.id, k)"
                    >
                      <span aria-hidden="true">{{ emoji[k] }}</span>
                      @if (counts().get(n.id)?.[k]; as c) { <span class="cnt" aria-hidden="true">{{ c }}</span> }
                    </button>
                  }
                </div>
                @if (open() === n.id) {
                  <div class="talk-thread" [id]="'tc-' + n.id">
                    @for (c of byName().get(n.id) ?? []; track c.id) {
                      <div class="talk-c">
                        <p>
                          <strong>{{ c.name }}</strong>
                          @if (c.relation) { <span class="tag tag-relation">{{ short(c.relation) | t }}</span> }
                          <span class="talk-text">{{ c.text }}</span>
                        </p>
                        @if (c.uid === uid()) {
                          <button mat-icon-button type="button" (click)="remove(c)" [attr.aria-label]="'Delete my comment' | t">
                            <mat-icon>delete_outline</mat-icon>
                          </button>
                        }
                      </div>
                    } @empty {
                      <p class="muted small">{{ 'No comments yet. Say something nice!' | t }}</p>
                    }
                    <form class="talk-form" (submit)="$event.preventDefault(); send(n.id)">
                      <mat-form-field appearance="outline" subscriptSizing="dynamic">
                        <mat-label>{{ 'Comment on {name}' | t: { name: n.name } }}</mat-label>
                        <input matInput [value]="draft()" (input)="draft.set($any($event.target).value)" [attr.maxlength]="max" autocomplete="off" />
                      </mat-form-field>
                      <button mat-flat-button type="submit" [disabled]="busy() || !draft().trim()">
                        <mat-icon>send</mat-icon> {{ 'Send' | t }}
                      </button>
                    </form>
                  </div>
                }
              </li>
            }
          </ul>
          @if (!showAll() && hiddenCount() > 0) {
            <button mat-button type="button" class="talk-more" (click)="showAll.set(true)">
              {{ 'Show all names ({n} more)' | t: { n: hiddenCount() } }}
            </button>
          }
        }
      </section>
    }
  `,
  styles: `
    .talk h2 {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0 0 4px;
    }
    .intro {
      margin: 0 0 12px;
    }
    .talk-list {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .talk-row {
      padding: 10px 0;
      border-top: 1px solid var(--nk-line);
    }
    .talk-name {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 6px;
      font-size: 1.1rem;
    }
    .talk-reacts {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .react {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      min-width: 44px;
      min-height: 40px;
      padding: 0 10px;
      border: 1px solid var(--nk-line);
      border-radius: 999px;
      background: var(--nk-surface);
      color: inherit;
      font: inherit;
      font-size: 1.05rem;
      cursor: pointer;
      transition: transform 0.12s ease, background-color 0.12s ease;
    }
    .react:active {
      transform: scale(0.94);
    }
    .react.on {
      border-color: var(--nk-gold-ink);
      background: color-mix(in srgb, var(--nk-marigold) 22%, transparent);
    }
    .react:focus-visible {
      outline: 2px solid var(--nk-gold-ink);
      outline-offset: 2px;
    }
    .cnt {
      font-size: 0.85rem;
      font-weight: 600;
    }
    .talk-open {
      margin-inline-start: auto;
    }
    .talk-open mat-icon {
      font-size: 20px;
      width: 20px;
      height: 20px;
    }
    .talk-thread {
      margin-top: 10px;
      padding: 10px 12px;
      border-radius: 12px;
      background: color-mix(in srgb, var(--nk-marigold) 8%, transparent);
    }
    .talk-c {
      display: flex;
      align-items: flex-start;
      gap: 4px;
    }
    .talk-c p {
      flex: 1;
      margin: 6px 0;
      overflow-wrap: anywhere;
    }
    .talk-text {
      margin-inline-start: 4px;
    }
    .talk-form {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      margin-top: 8px;
    }
    .talk-form mat-form-field {
      flex: 1 1 200px;
    }
    .talk-more {
      margin-top: 8px;
    }
    @media (prefers-reduced-motion: reduce) {
      .react {
        transition: none;
      }
    }
  `,
})
export class NameTalk {
  protected readonly ctx = inject(PollerContext);
  private readonly talk = inject(TalkService);
  private readonly prefs = inject(PrefsSync);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly keys = REACTIONS;
  protected readonly emoji = REACTION_EMOJI;
  protected readonly labels = REACTION_LABELS;
  protected readonly short = relationShort;
  protected readonly max = COMMENT_MAX;

  protected readonly enabled = computed(() => {
    const p = this.ctx.poll();
    return !!p && p.reactions && p.status !== 'draft' && this.ctx.hasVoted();
  });
  /** Listen only once the vote is on the server: the rules allow these reads after voting. */
  private readonly key = computed(() => (this.enabled() && this.ctx.voteOnServer() ? this.ctx.pollId() : null));

  protected readonly reactions = toSignal<NameReactions[] | null | undefined>(
    toObservable(this.key).pipe(
      distinctUntilChanged(),
      switchMap((id) => (id ? this.talk.reactions$(id).pipe(catchError(() => of(null))) : of(undefined))),
    ),
    { initialValue: undefined },
  );
  protected readonly comments = toSignal<NameComment[] | null | undefined>(
    toObservable(this.key).pipe(
      distinctUntilChanged(),
      switchMap((id) => (id ? this.talk.comments$(id, false).pipe(catchError(() => of(null))) : of(undefined))),
    ),
    { initialValue: undefined },
  );

  protected readonly uid = computed(() => this.ctx.voter()?.uid ?? null);
  protected readonly counts = computed(() => countReactions(this.reactions() ?? []));
  protected readonly mine = computed<Record<string, ReactionKey>>(
    () => (this.reactions() ?? []).find((r) => r.uid === this.uid())?.picks ?? {},
  );
  protected readonly byName = computed(() => {
    const out = new Map<string, NameComment[]>();
    for (const c of this.comments() ?? []) out.set(c.nameId, [...(out.get(c.nameId) ?? []), c]);
    return out;
  });
  protected readonly picks = computed(() => new Set(this.ctx.myPicks()));
  protected readonly showAll = signal(false);
  /** The voter's picks and names with reactions or comments, in ballot order. */
  private readonly active = computed(() =>
    this.ctx.names().filter((n) => this.picks().has(n.id) || totalReactions(this.counts().get(n.id)) > 0 || this.byName().has(n.id)),
  );
  protected readonly rows = computed(() => (this.showAll() ? this.ctx.names() : this.active()));
  protected readonly hiddenCount = computed(() => this.ctx.names().length - this.active().length);

  protected readonly open = signal<string | null>(null);
  protected readonly draft = signal('');
  protected readonly busy = signal(false);

  protected toggle(nameId: string): void {
    this.open.set(this.open() === nameId ? null : nameId);
    this.draft.set('');
  }

  protected async react(nameId: string, key: ReactionKey): Promise<void> {
    const pollId = this.ctx.pollId();
    const uid = this.uid();
    if (!pollId || !uid) return;
    try {
      await this.talk.react(pollId, uid, nameId, this.mine()[nameId] === key ? null : key);
    } catch (err) {
      this.toast.error(err);
    }
  }

  protected async send(nameId: string): Promise<void> {
    const pollId = this.ctx.pollId();
    const u = this.ctx.voter();
    const text = this.draft().trim();
    if (!pollId || !u || !text || this.busy()) return;
    const identity = this.prefs.identity();
    const name = identity?.displayName || this.ctx.myVote()?.displayName || u.displayName || '';
    const relation = identity?.relation ?? this.ctx.myVote()?.relation ?? null;
    this.busy.set(true);
    try {
      await this.talk.addComment(pollId, u.uid, nameId, text, name, relation);
      this.draft.set('');
    } catch (err) {
      this.toast.error(err);
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(c: NameComment): Promise<void> {
    const pollId = this.ctx.pollId();
    if (!pollId) return;
    const ok = await this.confirm.confirm({ title: 'Delete your comment?', message: 'It will be removed for everyone.', confirmText: 'Delete', danger: true });
    if (!ok) return;
    try {
      await this.talk.removeComment(pollId, c, false);
    } catch (err) {
      this.toast.error(err);
    }
  }
}
