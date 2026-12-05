import { ChangeDetectionStrategy, Component, computed, effect, inject, Injector, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router, RouterLink } from '@angular/router';
import { catchError, of, switchMap } from 'rxjs';
import { nakshatraLabel, rashiLabel } from '../../../core/data/jyotish.data';
import { Baby, babyLabel, SEX_ICONS, SEX_LABELS } from '../../../core/models/baby.model';
import { ACCENT_COLORS, Couple, coupleDisplayName } from '../../../core/models/couple.model';
import { BabiesService } from '../../../core/services/babies.service';
import { BreadcrumbService } from '../../../core/services/breadcrumb.service';
import { CouplesService } from '../../../core/services/couples.service';
import { formatDate, formatTob } from '../../../core/utils/date-utils';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';
import { SyllableChips } from '../../../shared/components/syllable-chips/syllable-chips';
import { InitialsPipe } from '../../../shared/pipes/initials.pipe';
import { AuditTimeline } from '../../family/audit-timeline';
import { CoOwnersCard } from '../../family/co-owners-card';
import { AdminStore } from '../admin-store';
import { ApprovalCard } from '../approvals/approval-card';
import { LimitsCard } from './limits-card';
import { Workspace } from '../workspace';
import { BabyActions } from '../babies/baby-actions';
import { CoupleActions } from './couple-actions';

@Component({
  selector: 'app-couple-detail',
  imports: [
    EmptyState,
    Skeleton,
    SyllableChips,
    InitialsPipe,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatTooltipModule,
    ApprovalCard,
    LimitsCard,
    CoOwnersCard,
    AuditTimeline,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './couple-detail.html',
  styleUrl: './couple-detail.scss',
})
export class CoupleDetail {
  readonly coupleId = input.required<string>();

  private readonly couplesSvc = inject(CouplesService);
  private readonly babiesSvc = inject(BabiesService);
  private readonly store = inject(AdminStore);
  protected readonly ws = inject(Workspace);
  private readonly coupleActions = inject(CoupleActions);
  private readonly babyActions = inject(BabyActions);
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  private readonly crumbs = inject(BreadcrumbService);

  protected readonly colors = ACCENT_COLORS;
  protected readonly sexIcons = SEX_ICONS;
  protected readonly sexLabels = SEX_LABELS;
  protected readonly formatDate = formatDate;
  protected readonly formatTob = formatTob;
  protected readonly rashiLabel = rashiLabel;
  protected readonly nakshatraLabel = nakshatraLabel;
  protected readonly babyLabel = babyLabel;

  protected readonly couple = toSignal<Couple | null | undefined>(
    toObservable(this.coupleId).pipe(switchMap((id) => this.couplesSvc.couple$(id).pipe(catchError(() => of(null))))),
    { initialValue: undefined },
  );
  protected readonly babies = toSignal<Baby[] | null | undefined>(
    toObservable(this.coupleId).pipe(switchMap((id) => this.babiesSvc.babies$(id).pipe(catchError(() => of(null))))),
    { initialValue: undefined },
  );
  protected readonly pollCounts = computed(() => {
    const counts = new Map<string, number>();
    for (const p of this.store.polls() ?? []) {
      if (p.coupleId === this.coupleId()) counts.set(p.babyId, (counts.get(p.babyId) ?? 0) + 1);
    }
    return counts;
  });

  constructor() {
    effect(() => {
      const c = this.couple();
      this.crumbs.set(
        this.ws.isAdmin
          ? [{ label: 'Couples', link: '/admin/couples' }, { label: c ? coupleDisplayName(c) : 'Couple' }]
          : [{ label: 'Babies' }],
      );
    });
  }

  protected editCouple(c: Couple): void {
    void this.coupleActions.edit(this.injector, c);
  }

  protected async deleteCouple(c: Couple): Promise<void> {
    if (await this.coupleActions.delete(c)) await this.router.navigateByUrl('/admin/couples');
  }

  protected async addBaby(c: Couple): Promise<void> {
    const id = await this.babyActions.edit(this.injector, c, null);
    if (id) await this.router.navigate(this.ws.babyLink(c.id, id));
  }

  /** Couples awaiting approval can explore the baby form without saving. */
  protected previewBaby(c: Couple): void {
    void this.babyActions.edit(this.injector, c, null, true);
  }

  protected editBaby(c: Couple, b: Baby): void {
    void this.babyActions.edit(this.injector, c, b);
  }

  protected deleteBaby(c: Couple, b: Baby): void {
    void this.babyActions.delete(c, b, this.pollCounts().get(b.id) ?? 0);
  }
}
