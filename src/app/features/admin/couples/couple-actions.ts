import { inject, Injectable, Injector } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { Couple, coupleDisplayName } from '../../../core/models/couple.model';
import { CouplesService } from '../../../core/services/couples.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmService } from '../../../shared/components/confirm-dialog/confirm-dialog';
import { openAdminDialog } from '../admin-store';
import { CoupleDialog } from './couple-dialog';

/** Create / edit / delete flows for couples, shared by the list and detail pages. */
@Injectable({ providedIn: 'root' })
export class CoupleActions {
  private readonly dialog = inject(MatDialog);
  private readonly couples = inject(CouplesService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  async edit(injector: Injector, couple: Couple | null): Promise<string | undefined> {
    const ref = openAdminDialog<CoupleDialog, Couple | null, string>(this.dialog, injector, CoupleDialog, {
      data: couple,
      width: '640px',
    });
    return firstValueFrom(ref.afterClosed());
  }

  /** Requires typing the couple's name when babies or polls would be deleted too. */
  async delete(couple: Couple): Promise<boolean> {
    const name = coupleDisplayName(couple);
    let polls = 0;
    try {
      polls = await this.couples.pollCount(couple.id);
    } catch {
      /* show the stronger confirmation anyway */
      polls = 1;
    }
    const cascade = couple.babyCount > 0 || polls > 0;
    const ok = await this.confirm.confirm({
      title: `Delete ${name}?`,
      message: cascade
        ? `This permanently deletes ${couple.babyCount} ${couple.babyCount === 1 ? 'baby' : 'babies'} and ${polls} ${
            polls === 1 ? 'poll' : 'polls'
          }, including every name, vote and suggestion. This can't be undone.`
        : 'This permanently deletes the couple. This can’t be undone.',
      confirmText: 'Delete',
      danger: true,
      requireText: cascade ? name : undefined,
    });
    if (!ok) return false;
    try {
      await this.couples.delete(couple.id);
      this.toast.success(`${name} deleted`);
      return true;
    } catch (err) {
      this.toast.error(err);
      return false;
    }
  }
}
