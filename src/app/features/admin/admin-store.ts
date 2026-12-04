import { computed, inject, Injectable, Injector } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatDialog, MatDialogConfig, MatDialogRef } from '@angular/material/dialog';
import { ComponentType } from '@angular/cdk/portal';
import { catchError, distinctUntilChanged, map, Observable, of, switchMap } from 'rxjs';
import { Couple } from '../../core/models/couple.model';
import { Feedback } from '../../core/models/feedback.model';
import { FeedbackService } from '../../core/services/feedback.service';
import { Poll, Suggestion, Vote } from '../../core/models/poll.model';
import { CouplesService } from '../../core/services/couples.service';
import { PollsService } from '../../core/services/polls.service';
import { SuggestionsService } from '../../core/services/suggestions.service';
import { VotesService } from '../../core/services/votes.service';
import { Workspace } from './workspace';

function safe<T>(obs: Observable<T>): Observable<T | null> {
  return obs.pipe(
    catchError((err: unknown) => {
      console.warn(err);
      return of(null);
    }),
  );
}

/**
 * Live data shared by the shell and pages (one listener each), scoped by the Workspace:
 * every couple for admins, or just the signed-in couple in the family portal.
 * Provided by each shell, so its listeners stop on logout.
 * undefined = loading, null = failed.
 */
@Injectable()
export class AdminStore {
  private readonly ws = inject(Workspace);
  private readonly couplesSvc = inject(CouplesService);
  private readonly pollsSvc = inject(PollsService);
  private readonly suggestionsSvc = inject(SuggestionsService);
  private readonly votesSvc = inject(VotesService);
  private readonly feedbackSvc = inject(FeedbackService);

  readonly couples = toSignal<Couple[] | null | undefined>(
    safe(
      this.ws.isAdmin
        ? this.couplesSvc.couples$()
        : this.ws.coupleId
          ? this.couplesSvc.couple$(this.ws.coupleId).pipe(map((c) => (c ? [c] : [])))
          : of([]),
    ),
    { initialValue: undefined },
  );

  readonly polls = toSignal<Poll[] | null | undefined>(
    safe(
      this.ws.isAdmin
        ? this.pollsSvc.polls$()
        : this.ws.coupleId
          ? this.pollsSvc.pollsForCouple$(this.ws.coupleId)
          : of([]),
    ),
    { initialValue: undefined },
  );

  /** Poll ids of the family portal (stable string so listeners only restart when the set changes). */
  readonly pollIds$ = toObservable(computed(() => (this.polls() ?? []).map((p) => p.id).join(','))).pipe(
    distinctUntilChanged(),
    map((ids) => (ids ? ids.split(',') : [])),
  );

  readonly pending = toSignal<Suggestion[] | null | undefined>(
    safe(
      this.ws.isAdmin
        ? this.suggestionsSvc.byStatus$('pending')
        : this.pollIds$.pipe(switchMap((ids) => this.suggestionsSvc.forPolls$(ids, 'pending'))),
    ),
    { initialValue: undefined },
  );

  /** Admin inbox (families never load it). */
  readonly feedback = toSignal<Feedback[] | null | undefined>(safe(this.ws.isAdmin ? this.feedbackSvc.all$() : of([])), {
    initialValue: undefined,
  });
  readonly newFeedbackCount = computed(() => (this.feedback() ?? []).filter((f) => f.status === 'new').length);

  readonly coupleById = computed(() => new Map((this.couples() ?? []).map((c) => [c.id, c])));
  readonly pollById = computed(() => new Map((this.polls() ?? []).map((p) => [p.id, p])));
  readonly pendingCount = computed(() => this.pending()?.length ?? 0);
  readonly pendingApprovals = computed(() => (this.couples() ?? []).filter((c) => c.approvalStatus === 'pending'));

  /** Votes for the dashboard: collection-group for admins, per poll for a couple. */
  allVotes$(): Observable<Vote[]> {
    return this.ws.isAdmin
      ? this.votesSvc.allVotes$()
      : this.pollIds$.pipe(switchMap((ids) => this.votesSvc.votesForPolls$(ids)));
  }

  /** Suggestions with a status, scoped to the workspace. */
  suggestions$(status: Suggestion['status']): Observable<Suggestion[]> {
    return this.ws.isAdmin
      ? this.suggestionsSvc.byStatus$(status)
      : this.pollIds$.pipe(switchMap((ids) => this.suggestionsSvc.forPolls$(ids, status)));
  }

  /** Existing name keys per poll (duplicate warnings), scoped to the workspace. */
  nameKeys$(): Observable<Map<string, Set<string>>> {
    return this.ws.isAdmin
      ? this.suggestionsSvc.nameKeysByPoll$()
      : this.pollIds$.pipe(switchMap((ids) => this.suggestionsSvc.nameKeysForPolls$(ids)));
  }
}

/**
 * Opens dialogs with the caller's injector so dialog content can see admin route providers
 * (date adapter, charts) and the Workspace. MatDialog itself lives in the root injector.
 */
export function openAdminDialog<T, D, R>(
  dialog: MatDialog,
  injector: Injector,
  component: ComponentType<T>,
  config: MatDialogConfig<D>,
): MatDialogRef<T, R> {
  const extra = config.panelClass ?? [];
  const panelClass = ['nk-form-dialog', ...(Array.isArray(extra) ? extra : [extra])];
  return dialog.open<T, D, R>(component, { maxWidth: '96vw', autoFocus: 'first-tabbable', ...config, panelClass, injector });
}
