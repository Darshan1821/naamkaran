import { inject, Injectable, Injector } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { Baby, babyLabel } from '../../../core/models/baby.model';
import { Couple } from '../../../core/models/couple.model';
import { babyLimitMessage, limitsOf } from '../../../core/models/limits.model';
import { BabiesService } from '../../../core/services/babies.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmService } from '../../../shared/components/confirm-dialog/confirm-dialog';
import { openAdminDialog } from '../admin-store';
import { BabyDialog, BabyDialogData } from './baby-dialog';

@Injectable({ providedIn: 'root' })
export class BabyActions {
  private readonly dialog = inject(MatDialog);
  private readonly babies = inject(BabiesService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  /** `preview`: the form works (try the syllable calculator) but can't be saved — for couples awaiting approval. */
  edit(injector: Injector, couple: Couple, baby: Baby | null, preview = false): Promise<string | undefined> {
    const max = limitsOf(couple).maxBabies;
    if (!baby && !preview && couple.babyCount >= max) {
      this.toast.error(babyLimitMessage(max));
      return Promise.resolve(undefined);
    }
    const ref = openAdminDialog<BabyDialog, BabyDialogData, string>(this.dialog, injector, BabyDialog, {
      data: { couple, baby, preview },
      width: '720px',
    });
    return firstValueFrom(ref.afterClosed());
  }

  async delete(couple: Couple, baby: Baby, pollCount: number): Promise<boolean> {
    const label = babyLabel(baby);
    const ok = await this.confirm.confirm({
      title: `Delete ${label}?`,
      message:
        pollCount > 0
          ? `This also deletes ${pollCount} ${pollCount === 1 ? 'poll' : 'polls'} with all their names, votes and suggestions. This can't be undone.`
          : 'This can’t be undone.',
      confirmText: 'Delete',
      danger: true,
      requireText: pollCount > 0 ? 'delete' : undefined,
    });
    if (!ok) return false;
    try {
      await this.babies.delete(couple.id, baby);
      this.toast.success('Baby deleted');
      return true;
    } catch (err) {
      this.toast.error(err);
      return false;
    }
  }
}
