import { ChangeDetectionStrategy, Component, computed, effect, inject, Injector, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router, RouterLink } from '@angular/router';
import { catchError, of, switchMap } from 'rxjs';
import { nakshatraLabel, rashiLabel } from '../../../core/data/jyotish.data';
import { Baby, babyLabel, SEX_ICONS, SEX_LABELS } from '../../../core/models/baby.model';
import { Couple, coupleDisplayName } from '../../../core/models/couple.model';
import { effectiveStatus, Poll } from '../../../core/models/poll.model';
import { BabiesService } from '../../../core/services/babies.service';
import { BreadcrumbService } from '../../../core/services/breadcrumb.service';
import { CouplesService } from '../../../core/services/couples.service';
import { PollsService } from '../../../core/services/polls.service';
import { ToastService } from '../../../core/services/toast.service';
import { limitsOf, pollLimitMessage } from '../../../core/models/limits.model';
import { formatDate, formatTob } from '../../../core/utils/date-utils';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';
import { SyllableChips } from '../../../shared/components/syllable-chips/syllable-chips';
import { NameIdeasData, NameIdeasDialog } from '../../family/name-ideas-dialog';
import { openAdminDialog } from '../admin-store';
import { Workspace } from '../workspace';
import { PollCreateData, PollCreateDialog } from '../polls/poll-create-dialog';
import { BabyActions } from './baby-actions';

@Component({
  selector: 'app-baby-detail',
  imports: [EmptyState, Skeleton, SyllableChips, RouterLink, MatButtonModule, MatIconModule, MatTooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './baby-detail.html',
  styleUrl: './baby-detail.scss',
})
export class BabyDetail {
  readonly coupleId = input.required<string>();
  readonly babyId = input.required<string>();

  private readonly couplesSvc = inject(CouplesService);
  private readonly babiesSvc = inject(BabiesService);
  private readonly pollsSvc = inject(PollsService);
  private readonly toast = inject(ToastService);
  private readonly actions = inject(BabyActions);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  private readonly crumbs = inject(BreadcrumbService);
  protected readonly ws = inject(Workspace);

  protected readonly sexIcons = SEX_ICONS;
  protected readonly sexLabels = SEX_LABELS;
  protected readonly formatDate = formatDate;
  protected readonly formatTob = formatTob;
  protected readonly rashiLabel = rashiLabel;
  protected readonly nakshatraLabel = nakshatraLabel;
  protected readonly effectiveStatus = effectiveStatus;

  private readonly ids = computed(() => ({ c: this.coupleId(), b: this.babyId() }));

  protected readonly couple = toSignal<Couple | null | undefined>(
    toObservable(this.coupleId).pipe(switchMap((id) => this.couplesSvc.couple$(id).pipe(catchError(() => of(null))))),
    { initialValue: undefined },
  );
  protected readonly baby = toSignal<Baby | null | undefined>(
    toObservable(this.ids).pipe(switchMap(({ c, b }) => this.babiesSvc.baby$(c, b).pipe(catchError(() => of(null))))),
    { initialValue: undefined },
  );
  protected readonly polls = toSignal<Poll[] | null | undefined>(
    toObservable(this.ids).pipe(switchMap(({ c, b }) => this.pollsSvc.pollsForBaby$(c, b).pipe(catchError(() => of(null))))),
    { initialValue: undefined },
  );
  constructor() {
    effect(() => {
      const c = this.couple();
      const b = this.baby();
      this.crumbs.set(
        this.ws.isAdmin
          ? [
              { label: 'Couples', link: '/admin/couples' },
              { label: c ? coupleDisplayName(c) : 'Couple', link: `/admin/couples/${this.coupleId()}` },
              { label: b ? babyLabel(b) : 'Baby' },
            ]
          : [{ label: 'Babies', link: '/family/babies' }, { label: b ? babyLabel(b) : 'Baby' }],
      );
    });
  }

  protected label(b: Baby): string {
    return babyLabel(b);
  }

  protected edit(c: Couple, b: Baby): void {
    void this.actions.edit(this.injector, c, b);
  }

  protected async remove(c: Couple, b: Baby): Promise<void> {
    if (await this.actions.delete(c, b, this.polls()?.length ?? 0)) {
      await this.router.navigate(this.ws.coupleLink(c.id));
    }
  }

  protected async createPoll(c: Couple, b: Baby): Promise<void> {
    const max = limitsOf(c).maxPolls;
    if (c.pollCount >= max) {
      this.toast.error(pollLimitMessage(max));
      return;
    }
    const ref = openAdminDialog<PollCreateDialog, PollCreateData, string>(this.dialog, this.injector, PollCreateDialog, {
      data: { couple: c, baby: b },
      width: '820px',
      disableClose: true,
    });
    ref.afterClosed().subscribe((id) => {
      if (id) void this.router.navigate(this.ws.pollLink(id));
    });
  }

  /** Name library filtered to this baby's syllables; can add straight to one of its polls. */
  protected ideas(b: Baby): void {
    openAdminDialog<NameIdeasDialog, NameIdeasData, void>(this.dialog, this.injector, NameIdeasDialog, {
      data: { syllables: b.finalSyllables, sex: b.sex, polls: this.ws.canEdit() ? (this.polls() ?? []) : [] },
      width: '760px',
    });
  }

  /** "Reveal name" → the Reveal tab of the most recent poll. */
  protected revealTarget(): Poll | null {
    return this.polls()?.[0] ?? null;
  }
}
