import { inject, Injectable } from '@angular/core';
import { Couple, coupleDisplayName } from '../../../core/models/couple.model';
import { CouplesService, ReviewAction } from '../../../core/services/couples.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmService } from '../../../shared/components/confirm-dialog/confirm-dialog';

const SUCCESS: Readonly<Record<ReviewAction, string>> = {
  approve: 'approved',
  reject: 'rejected',
  suspend: 'suspended',
  reinstate: 'reinstated',
};

/** Admin approve / reject / suspend / reinstate flows with their prompts, for one or many couples. */
@Injectable({ providedIn: 'root' })
export class ApprovalActions {
  private readonly couples = inject(CouplesService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  /** Returns true when the action was applied. */
  async run(list: readonly Couple[], action: ReviewAction): Promise<boolean> {
    if (!list.length) return false;
    const who = list.length === 1 ? coupleDisplayName(list[0]) : `${list.length} couples`;
    let note: string | null;
    switch (action) {
      case 'approve':
        note = await this.confirm.prompt({
          title: `Approve ${who}?`,
          message: 'They can then add babies, create polls and moderate suggestions for their own family.',
          inputLabel: 'Welcome note (optional, shown to the couple)',
          confirmText: 'Approve',
          icon: 'verified',
        });
        break;
      case 'reject':
        note = await this.confirm.prompt({
          title: `Reject ${who}?`,
          message: 'The couple sees your reason and can fix their details and resubmit.',
          inputLabel: 'Reason (required)',
          confirmText: 'Reject',
          danger: true,
        });
        if (note !== null && !note.trim()) {
          this.toast.error('Please give a reason so the couple knows what to change.');
          return false;
        }
        break;
      case 'suspend':
        note = await this.confirm.prompt({
          title: `Suspend ${who}?`,
          message:
            'Their portal becomes read-only. Existing poll links keep working; close their polls from the Polls page if needed.',
          inputLabel: 'Reason (optional, shown to the couple)',
          confirmText: 'Suspend',
          danger: true,
        });
        break;
      case 'reinstate':
        note = (await this.confirm.confirm({
          title: `Reinstate ${who}?`,
          message: 'They can manage their babies and polls again.',
          confirmText: 'Reinstate',
          icon: 'restart_alt',
        }))
          ? ''
          : null;
        break;
    }
    if (note === null) return false;
    try {
      for (const c of list) await this.couples.review(c, action, note);
      this.toast.success(`${who} ${SUCCESS[action]}`);
      return true;
    } catch (err) {
      this.toast.error(err);
      return false;
    }
  }
}
