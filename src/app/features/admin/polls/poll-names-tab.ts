import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, computed, inject, Injector, input, linkedSignal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { GENDER_LABELS, Poll, PollName, Vote } from '../../../core/models/poll.model';
import { PollsService } from '../../../core/services/polls.service';
import { ToastService } from '../../../core/services/toast.service';
import { computeTally } from '../../../core/utils/tally';
import { ConfirmService } from '../../../shared/components/confirm-dialog/confirm-dialog';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';
import { NameIdeasData, NameIdeasDialog } from '../../family/name-ideas-dialog';
import { openAdminDialog } from '../admin-store';
import { AddNamesData, AddNamesDialog, EditNameData, EditNameDialog } from './name-dialogs';

@Component({
  selector: 'app-poll-names-tab',
  imports: [DragDropModule, MatButtonModule, MatIconModule, MatSlideToggleModule, MatTooltipModule, EmptyState, Skeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="row">
      <p class="muted small spacer">
        @if (!readonly()) { Drag to reorder. }
        Hidden names disappear from the ballot but keep their past votes.
      </p>
      <button mat-stroked-button (click)="ideas()"><mat-icon>auto_awesome</mat-icon> Name ideas</button>
      @if (!readonly()) {
        <button mat-flat-button (click)="add()"><mat-icon>add</mat-icon> Add names</button>
      }
    </div>
    @if (names() === undefined) {
      <app-skeleton variant="rows" [count]="5" />
    } @else if (!list().length) {
      <app-empty-state icon="format_list_bulleted" title="No names yet" message="Add names one at a time or paste a whole list.">
        @if (!readonly()) {
          <button mat-flat-button (click)="add()"><mat-icon>add</mat-icon> Add names</button>
        }
      </app-empty-state>
    } @else {
      <ul class="names" cdkDropList [cdkDropListDisabled]="readonly()" (cdkDropListDropped)="drop($event)">
        @for (n of list(); track n.id) {
          <li class="nrow" cdkDrag [class.inactive]="!n.isActive">
            @if (!readonly()) {
              <mat-icon class="handle" cdkDragHandle>drag_indicator</mat-icon>
            }
            <div class="main">
              <span class="name-display nm">{{ n.name }}</span>
              @if (n.meaning) { <span class="muted small">{{ n.meaning }}</span> }
              <span class="tags">
                <span [class]="'tag tag-' + n.gender">{{ genders[n.gender] }}</span>
                @if (n.startsWithSyllable) {
                  <span class="tag tag-match">✓ Matches syllables</span>
                } @else {
                  <span class="tag tag-nomatch">Doesn't match</span>
                }
                @if (n.source === 'suggestion') {
                  <span class="tag tag-suggested" [title]="n.suggestedByEmail ?? ''">Suggested</span>
                }
                @if (n.origin) { <span class="tag">{{ n.origin }}</span> }
              </span>
            </div>
            <span class="votes"><strong>{{ voteCount(n.id) }}</strong><small>votes</small></span>
            <mat-slide-toggle [checked]="n.isActive" [disabled]="readonly()" (change)="toggle(n, $event.checked)" [matTooltip]="n.isActive ? 'Visible' : 'Hidden'" [attr.aria-label]="'Show ' + n.name + ' on ballot'" />
            @if (!readonly()) {
              <button mat-icon-button (click)="edit(n)" aria-label="Edit"><mat-icon>edit</mat-icon></button>
              <button mat-icon-button (click)="remove(n)" aria-label="Delete"><mat-icon>delete</mat-icon></button>
            }
          </li>
        }
      </ul>
    }
  `,
  styles: `
    .names {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .nrow {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 12px;
      border-radius: var(--nk-radius-sm);
      background: var(--nk-surface);
      border: 1px solid var(--nk-line);
    }
    .nrow.inactive {
      opacity: 0.55;
    }
    .handle {
      cursor: grab;
      color: var(--nk-ink-soft);
    }
    .main {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .nm {
      font-size: 1.2rem;
      font-weight: 600;
    }
    .tags {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
    .votes {
      display: flex;
      flex-direction: column;
      align-items: center;
      min-width: 48px;
      font-variant-numeric: tabular-nums;
    }
    .votes small {
      color: var(--nk-ink-soft);
    }
    .cdk-drag-placeholder {
      opacity: 0.3;
    }
  `,
})
export class PollNamesTab {
  readonly poll = input.required<Poll>();
  readonly names = input.required<PollName[] | null | undefined>();
  readonly votes = input<readonly Vote[]>([]);
  readonly readonly = input(false);

  private readonly polls = inject(PollsService);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  protected readonly genders = GENDER_LABELS;

  /** Local copy so drag-reorder is instant; resyncs on every live update. */
  protected readonly list = linkedSignal(() => [...(this.names() ?? [])]);
  private readonly tally = computed(() => computeTally(this.names() ?? [], this.votes(), true));

  protected voteCount(id: string): number {
    return this.tally().byId.get(id)?.votes ?? 0;
  }

  protected async drop(e: CdkDragDrop<PollName[]>): Promise<void> {
    if (e.previousIndex === e.currentIndex) return;
    const list = [...this.list()];
    moveItemInArray(list, e.previousIndex, e.currentIndex);
    this.list.set(list);
    try {
      await this.polls.reorderNames(this.poll().id, list.map((n) => n.id));
    } catch (err) {
      this.toast.error(err);
    }
  }

  protected async toggle(n: PollName, active: boolean): Promise<void> {
    try {
      await this.polls.setNameActive(this.poll().id, n.id, active);
      this.toast.info(active ? `${n.name} is back on the ballot` : `${n.name} is hidden from pollers`);
    } catch (err) {
      this.toast.error(err);
    }
  }

  protected ideas(): void {
    const p = this.poll();
    openAdminDialog<NameIdeasDialog, NameIdeasData, void>(this.dialog, this.injector, NameIdeasDialog, {
      data: {
        syllables: p.syllables,
        sex: p.babySex,
        polls: this.readonly() ? [] : [p],
        existingKeys: (this.names() ?? []).map((n) => n.nameLower),
      },
      width: '760px',
    });
  }

  protected add(): void {
    openAdminDialog<AddNamesDialog, AddNamesData, boolean>(this.dialog, this.injector, AddNamesDialog, {
      data: { poll: this.poll(), existingKeys: (this.names() ?? []).map((n) => n.nameLower) },
      width: '760px',
    });
  }

  protected edit(n: PollName): void {
    openAdminDialog<EditNameDialog, EditNameData, boolean>(this.dialog, this.injector, EditNameDialog, {
      data: { poll: this.poll(), name: n, existingKeys: (this.names() ?? []).map((x) => x.nameLower) },
      width: '520px',
    });
  }

  protected async remove(n: PollName): Promise<void> {
    const votes = this.voteCount(n.id);
    const ok = await this.confirm.confirm({
      title: `Delete “${n.name}”?`,
      message: votes
        ? `${votes} ${votes === 1 ? 'person has' : 'people have'} voted for this name. Their votes for it will no longer be counted. Tip: hide it instead to keep the history.`
        : 'This removes the name from the poll.',
      confirmText: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      await this.polls.deleteName(this.poll().id, n);
      this.toast.success('Name deleted');
    } catch (err) {
      this.toast.error(err);
    }
  }
}
