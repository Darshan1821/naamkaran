import { computed, inject, Injectable, Signal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { catchError, of, switchMap } from 'rxjs';
import { OwnerRole } from '../../core/models/family.model';
import { AuthService } from '../../core/services/auth.service';
import { FamilyService } from '../../core/services/family.service';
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
  /** This person's role in the family (admins: co-parent). Missing on older owners = co-parent. */
  readonly role: Signal<OwnerRole>;
  /** May create/edit babies, polls, settings and reveals (approved co-parents). */
  readonly canEdit: Signal<boolean>;
  /** May manage names, suggestions and recorded votes (approved co-parents and helpers). */
  readonly canModerate: Signal<boolean>;
  /** May edit the couple profile and settings (co-parents; anything but suspended). */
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
      const auth = inject(AuthService);
      const family = inject(FamilyService);
      const owner = toSignal(
        toObservable(computed(() => auth.user()?.uid ?? null)).pipe(
          switchMap((uid) => (uid ? family.owner$(uid).pipe(catchError(() => of(null))) : of(null))),
        ),
        { initialValue: null },
      );
      // While loading, assume co-parent (true for nearly everyone); the rules enforce the real role.
      this.role = computed(() => owner()?.role ?? 'coparent');
      this.canEdit = computed(() => this.status() === 'approved' && this.role() === 'coparent');
      this.canModerate = computed(() => this.status() === 'approved' && this.role() !== 'viewer');
      this.canEditProfile = computed(() => !!this.status() && this.status() !== 'suspended' && this.role() === 'coparent');
    } else {
      this.kind = 'admin';
      this.base = '/admin';
      this.coupleId = null;
      this.couple = signal(undefined);
      this.status = signal(null);
      this.role = signal('coparent');
      this.canEdit = signal(true);
      this.canModerate = signal(true);
      this.canEditProfile = signal(true);
    }
  }

  get isAdmin(): boolean {
    return this.kind === 'admin';
  }

  /** Short label shown where an action is locked. */
  readonly lockedReason = computed(() => {
    if (this.status() === 'approved' && this.role() !== 'coparent') {
      return this.role() === 'helper' ? 'As a helper you can manage names, suggestions and recorded votes' : 'You can view, but only co-parents can make changes';
    }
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
