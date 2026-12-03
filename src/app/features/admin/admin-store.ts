import { computed, inject, Injectable, Injector } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatDialog, MatDialogConfig, MatDialogRef } from '@angular/material/dialog';
import { ComponentType } from '@angular/cdk/portal';
import { catchError, Observable, of } from 'rxjs';
import { Couple } from '../../core/models/couple.model';
import { Poll, Suggestion } from '../../core/models/poll.model';
import { CouplesService } from '../../core/services/couples.service';
import { PollsService } from '../../core/services/polls.service';
import { SuggestionsService } from '../../core/services/suggestions.service';

function safe<T>(obs: Observable<T>): Observable<T | null> {
  return obs.pipe(
    catchError((err: unknown) => {
      console.warn(err);
      return of(null);
    }),
  );
}

/**
 * Live, admin-wide data shared by the shell and pages (one listener each).
 * Provided by the admin shell, so its listeners stop on logout.
 * undefined = loading, null = failed.
 */
@Injectable()
export class AdminStore {
  readonly couples = toSignal<Couple[] | null | undefined>(safe(inject(CouplesService).couples$()), { initialValue: undefined });
  readonly polls = toSignal<Poll[] | null | undefined>(safe(inject(PollsService).polls$()), { initialValue: undefined });
  readonly pending = toSignal<Suggestion[] | null | undefined>(safe(inject(SuggestionsService).byStatus$('pending')), {
    initialValue: undefined,
  });

  readonly coupleById = computed(() => new Map((this.couples() ?? []).map((c) => [c.id, c])));
  readonly pollById = computed(() => new Map((this.polls() ?? []).map((p) => [p.id, p])));
  readonly pendingCount = computed(() => this.pending()?.length ?? 0);
}

/**
 * Opens dialogs with the caller's injector so dialog content can see admin route providers
 * (date adapter, charts). MatDialog itself lives in the root injector.
 */
export function openAdminDialog<T, D, R>(
  dialog: MatDialog,
  injector: Injector,
  component: ComponentType<T>,
  config: MatDialogConfig<D>,
): MatDialogRef<T, R> {
  return dialog.open<T, D, R>(component, { maxWidth: '96vw', autoFocus: 'first-tabbable', ...config, injector });
}
