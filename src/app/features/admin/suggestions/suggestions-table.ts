import { ChangeDetectionStrategy, Component, computed, inject, Injector, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { catchError, firstValueFrom, map, of, switchMap } from 'rxjs';
import { startsWithSyllable } from '../../../core/data/jyotish.data';
import { Suggestion, SuggestionStatus } from '../../../core/models/poll.model';
import { SuggestionsService } from '../../../core/services/suggestions.service';
import { ToastService } from '../../../core/services/toast.service';
import { nameKey } from '../../../core/utils/name-utils';
import { ConfirmService } from '../../../shared/components/confirm-dialog/confirm-dialog';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';
import { RelativeTimePipe } from '../../../shared/pipes/relative-time.pipe';
import { AdminStore, openAdminDialog } from '../admin-store';
import { Workspace } from '../workspace';
import { ApproveDialog, ApproveResult } from './approve-dialog';

/** Moderation queue: all polls (no pollId) or one poll. */
@Component({
  selector: 'app-suggestions-table',
  imports: [
    RouterLink,
    MatButtonModule,
    MatCheckboxModule,
    MatChipsModule,
    MatFormFieldModule,
    MatIconModule,
    MatSelectModule,
    MatTooltipModule,
    EmptyState,
    Skeleton,
    RelativeTimePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './suggestions-table.html',
  styleUrl: './suggestions-table.scss',
})
export class SuggestionsTable {
  readonly pollId = input<string | null>(null);
  readonly readonly = input(false);

  private readonly svc = inject(SuggestionsService);
  private readonly store = inject(AdminStore);
  protected readonly ws = inject(Workspace);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly status = signal<SuggestionStatus>('pending');
  protected readonly pollFilter = signal<string | null>(null);
  protected readonly selected = signal<ReadonlySet<string>>(new Set());
  protected readonly busy = signal(false);
  protected readonly polls = this.store.polls;

  private readonly source = computed(() => ({ pollId: this.pollId(), status: this.status() }));

  private readonly raw = toSignal<Suggestion[] | null | undefined>(
    toObservable(this.source).pipe(
      switchMap(({ pollId, status }) =>
        (pollId
          ? this.svc.forPoll$(pollId).pipe(map((list) => list.filter((s) => s.status === status)))
          : this.store.suggestions$(status)
        ).pipe(catchError((err: unknown) => {
          console.warn(err);
          return of(null);
        })),
      ),
    ),
    { initialValue: undefined },
  );

  private readonly nameKeys = toSignal(this.store.nameKeys$().pipe(catchError(() => of(new Map<string, Set<string>>()))), {
    initialValue: new Map<string, Set<string>>(),
  });

  protected readonly loading = computed(() => this.raw() === undefined);
  protected readonly failed = computed(() => this.raw() === null);

  protected readonly rows = computed(() => {
    const byPoll = this.store.pollById();
    const filter = this.pollFilter();
    return (this.raw() ?? [])
      .filter((s) => !filter || s.pollId === filter)
      .map((s) => {
        const poll = byPoll.get(s.pollId);
        return {
          s,
          poll,
          matches: poll ? startsWithSyllable(s.name, poll.syllables) : false,
          duplicate: this.nameKeys().get(s.pollId)?.has(nameKey(s.name)) ?? false,
        };
      });
  });

  protected readonly allSelected = computed(() => this.rows().length > 0 && this.rows().every((r) => this.selected().has(r.s.id)));
  protected readonly someSelected = computed(() => this.selected().size > 0 && !this.allSelected());
  private readonly selectedSuggestions = computed(() => this.rows().filter((r) => this.selected().has(r.s.id)).map((r) => r.s));

  protected setStatus(s: SuggestionStatus | null): void {
    if (!s) return;
    this.status.set(s);
    this.selected.set(new Set());
  }

  protected toggle(id: string, on: boolean): void {
    const next = new Set(this.selected());
    if (on) next.add(id);
    else next.delete(id);
    this.selected.set(next);
  }

  protected toggleAll(on: boolean): void {
    this.selected.set(on ? new Set(this.rows().map((r) => r.s.id)) : new Set());
  }

  protected async approveOne(s: Suggestion): Promise<void> {
    const ref = openAdminDialog<ApproveDialog, Suggestion, ApproveResult>(this.dialog, this.injector, ApproveDialog, {
      data: s,
      width: '480px',
    });
    const result = await firstValueFrom(ref.afterClosed());
    if (!result) return;
    const syllables = this.store.pollById().get(s.pollId)?.syllables ?? [];
    await this.run(() => this.svc.approve([{ suggestion: s, ...result, syllables }]), `“${result.name}” is now on the ballot`);
  }

  protected async rejectOne(s: Suggestion): Promise<void> {
    const reason = await this.confirm.prompt({
      title: `Reject “${s.name}”?`,
      message: 'The suggester will see it as “Not added”.',
      inputLabel: 'Reason (optional, for your records)',
      confirmText: 'Reject',
    });
    if (reason === null) return;
    await this.run(() => this.svc.reject([s], reason), 'Suggestion rejected');
  }

  protected async bulkApprove(): Promise<void> {
    const list = this.selectedSuggestions();
    const ok = await this.confirm.confirm({
      title: `Approve ${list.length} suggestions?`,
      message: 'They will be added to their ballots exactly as suggested.',
      confirmText: 'Approve all',
    });
    if (!ok) return;
    const byPoll = this.store.pollById();
    await this.run(
      () =>
        this.svc.approve(
          list.map((s) => ({ suggestion: s, name: s.name, meaning: s.meaning, syllables: byPoll.get(s.pollId)?.syllables ?? [] })),
        ),
      `${list.length} names added to ballots`,
    );
  }

  protected async bulkReject(): Promise<void> {
    const list = this.selectedSuggestions();
    const reason = await this.confirm.prompt({
      title: `Reject ${list.length} suggestions?`,
      message: 'They will not be added to the ballot.',
      inputLabel: 'Reason (optional)',
      confirmText: 'Reject all',
    });
    if (reason === null) return;
    await this.run(() => this.svc.reject(list, reason), `${list.length} suggestions rejected`);
  }

  private async run(fn: () => Promise<void>, success: string): Promise<void> {
    this.busy.set(true);
    try {
      await fn();
      this.selected.set(new Set());
      this.toast.success(success);
    } catch (err) {
      this.toast.error(err);
    } finally {
      this.busy.set(false);
    }
  }
}
