import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { catchError, of, switchMap } from 'rxjs';
import { AuditEntry } from '../../core/models/family.model';
import { AuditService } from '../../core/services/audit.service';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';
import { Skeleton } from '../../shared/components/skeleton/skeleton';

function iconFor(action: string): string {
  const [area, verb] = action.split('.');
  if (verb === 'deleted' || verb === 'removed' || verb === 'revoked') return 'delete';
  if (area === 'couple') return verb === 'approve' ? 'verified' : verb === 'suspend' ? 'block' : 'family_restroom';
  if (area === 'reveal') return 'celebration';
  if (area === 'suggestion') return 'lightbulb';
  if (area === 'invite' || area === 'owner') return 'group_add';
  if (area === 'baby') return 'child_care';
  return 'how_to_vote';
}

/** Recent audit-log entries for a couple (who changed what, when). */
@Component({
  selector: 'app-audit-timeline',
  imports: [MatIconModule, RelativeTimePipe, Skeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="nk-card">
      <h3>Activity log</h3>
      @if (entries() === undefined) {
        <app-skeleton variant="rows" [count]="3" />
      } @else if (entries() === null) {
        <p class="muted small">The activity log isn't available yet (deploy the Firestore rules and indexes).</p>
      } @else if (!entries()?.length) {
        <p class="muted small">Changes to this family's babies, polls and reveal will be listed here.</p>
      } @else {
        <ol>
          @for (e of entries(); track e.id) {
            <li>
              <mat-icon>{{ icon(e.action) }}</mat-icon>
              <div>
                <div>{{ e.summary }}</div>
                <div class="muted small">
                  {{ e.actorRole === 'admin' ? 'Naamkaran team' : e.actorEmail }} · {{ e.createdAt | relativeTime }}
                </div>
              </div>
            </li>
          }
        </ol>
      }
    </section>
  `,
  styles: `
    h3 {
      margin: 0 0 8px;
    }
    ol {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-height: 420px;
      overflow: auto;
    }
    li {
      display: flex;
      gap: 10px;
      align-items: flex-start;
    }
    li mat-icon {
      color: var(--nk-ink-soft);
      flex: none;
    }
  `,
})
export class AuditTimeline {
  readonly coupleId = input.required<string>();
  private readonly audit = inject(AuditService);
  protected readonly icon = iconFor;

  protected readonly entries = toSignal<AuditEntry[] | null | undefined>(
    toObservable(this.coupleId).pipe(
      switchMap((id) =>
        this.audit.forCouple$(id).pipe(
          catchError((err: unknown) => {
            console.warn(err);
            return of(null);
          }),
        ),
      ),
    ),
    { initialValue: undefined },
  );
}
