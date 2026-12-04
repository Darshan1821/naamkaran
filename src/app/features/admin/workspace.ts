import { computed, inject, Injectable, Signal, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { catchError, of } from 'rxjs';
import { ApprovalStatus, Couple } from '../../core/models/couple.model';
import { CouplesService } from '../../core/services/couples.service';

export type WorkspaceKind = 'admin' | 'family';

/**
 * Where the shared management screens are running: the platform admin area (all couples) or a
 * couple's own portal (one couple, editable only once approved). Provided by each shell.
 * The UI reads it to hide or disable actions and to build links; Firestore rules enforce the same limits.
 */
@Injectable()
export class Workspace {
  readonly kind: WorkspaceKind;
  readonly base: '/admin' | '/family';
  /** The couple of the family portal; null for admins. */
  readonly coupleId: string | null;
  /** Live couple (family only): undefined while loading, null if it can't be read. */
  readonly couple: Signal<Couple | null | undefined>;
  readonly status: Signal<ApprovalStatus | null>;
  /** May create/edit babies, polls, names, suggestions and reveals. */
  readonly canEdit: Signal<boolean>;
  /** May edit the couple profile (family: anything but suspended). */
  readonly canEditProfile: Signal<boolean>;

  constructor() {
    const route = inject(ActivatedRoute);
    const coupleId = route.snapshot.data['coupleId'];
    // The family shell route always resolves `coupleId` (possibly '' if it couldn't be read).
    if (typeof coupleId === 'string') {
      this.kind = 'family';
      this.base = '/family';
      this.coupleId = coupleId;
      this.couple = coupleId
        ? toSignal(inject(CouplesService).couple$(coupleId).pipe(catchError(() => of(null))), { initialValue: undefined })
        : signal(null);
      this.status = computed(() => this.couple()?.approvalStatus ?? null);
      this.canEdit = computed(() => this.status() === 'approved');
      this.canEditProfile = computed(() => !!this.status() && this.status() !== 'suspended');
    } else {
      this.kind = 'admin';
      this.base = '/admin';
      this.coupleId = null;
      this.couple = signal(undefined);
      this.status = signal(null);
      this.canEdit = signal(true);
      this.canEditProfile = signal(true);
    }
  }

  get isAdmin(): boolean {
    return this.kind === 'admin';
  }

  /** Short label shown where an action is locked. */
  readonly lockedReason = computed(() => {
    switch (this.status()) {
      case 'pending':
        return 'Available after your profile is approved';
      case 'rejected':
        return 'Resubmit your profile for approval first';
      case 'suspended':
        return 'Your profile is suspended';
      default:
        return '';
    }
  });

  coupleLink(coupleId: string): unknown[] {
    return this.isAdmin ? ['/admin/couples', coupleId] : ['/family/babies'];
  }

  babyLink(coupleId: string, babyId: string): unknown[] {
    return this.isAdmin ? ['/admin/couples', coupleId, 'babies', babyId] : ['/family/babies', babyId];
  }

  pollLink(pollId: string): unknown[] {
    return [this.base, 'polls', pollId];
  }

  pollsLink(): string {
    return `${this.base}/polls`;
  }
}
