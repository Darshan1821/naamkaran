import { ChangeDetectionStrategy, Component, effect, inject, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { APPROVAL_LABELS } from '../../core/models/couple.model';
import { BreadcrumbService } from '../../core/services/breadcrumb.service';
import { CouplesService } from '../../core/services/couples.service';
import { FamilyService } from '../../core/services/family.service';
import { ToastService } from '../../core/services/toast.service';
import { errorCode } from '../../core/utils/error-messages';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { Skeleton } from '../../shared/components/skeleton/skeleton';
import { Workspace } from '../admin/workspace';
import { AuditTimeline } from './audit-timeline';
import { CoOwnersCard } from './co-owners-card';
import { CoupleForm, CoupleFormFields, createCoupleForm, readCoupleForm } from './couple-form';

/** Family portal: edit the couple profile (and resubmit after a rejection), co-owners, activity. */
@Component({
  selector: 'app-profile-page',
  imports: [MatButtonModule, MatIconModule, MatProgressSpinnerModule, PageHeader, Skeleton, CoupleFormFields, CoOwnersCard, AuditTimeline],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <app-page-header title="Our profile" subtitle="Your family details, who manages them, and recent activity" eyebrow="Family portal" />
      @if (ws.couple() === undefined || !form()) {
        <app-skeleton variant="block" [count]="1" [height]="320" />
      } @else if (ws.couple(); as c) {
        <section class="nk-card">
          <div class="row">
            <h3 class="spacer">Family details</h3>
            <span [class]="'status-chip st-' + c.approvalStatus">{{ labels[c.approvalStatus] }}</span>
          </div>
          @if (form(); as f) {
            <app-couple-form-fields [form]="f" [showLook]="true" />
            @if (ws.canEditProfile()) {
              <div class="row actions">
                <button mat-button (click)="reset()" [disabled]="!f.dirty || busy()">Discard changes</button>
                @if (c.approvalStatus === 'rejected') {
                  <button mat-flat-button (click)="save(true)" [disabled]="busy()">
                    @if (busy()) {
                      <mat-spinner diameter="18" />
                    }
                    Save &amp; resubmit for review
                  </button>
                } @else {
                  <button mat-flat-button (click)="save(false)" [disabled]="busy() || !f.dirty">
                    @if (busy()) {
                      <mat-spinner diameter="18" />
                    }
                    Save changes
                  </button>
                }
              </div>
            }
          }
        </section>
        <div class="panels">
          <app-co-owners-card [couple]="c" />
          <app-audit-timeline [coupleId]="c.id" />
        </div>
      } @else {
        <p class="muted">We couldn't load your profile. Check your connection and reload.</p>
      }
    </div>
  `,
  styles: `
    .actions {
      justify-content: flex-end;
      margin-top: 16px;
    }
    .panels {
      display: grid;
      gap: 16px;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 380px), 1fr));
      margin-top: 16px;
      align-items: start;
    }
    .st-approved {
      background: var(--nk-unisex-bg);
      color: var(--nk-unisex-fg);
    }
    .st-pending {
      background: color-mix(in srgb, var(--nk-marigold) 25%, transparent);
    }
    .st-rejected,
    .st-suspended {
      background: color-mix(in srgb, var(--mat-sys-error) 15%, transparent);
      color: var(--mat-sys-error);
    }
  `,
})
export class ProfilePage {
  protected readonly ws = inject(Workspace);
  private readonly couples = inject(CouplesService);
  private readonly family = inject(FamilyService);
  private readonly toast = inject(ToastService);
  protected readonly labels = APPROVAL_LABELS;
  protected readonly busy = signal(false);
  protected readonly form = signal<CoupleForm | null>(null);

  constructor() {
    inject(BreadcrumbService).set([{ label: 'Our profile' }]);
    // Build the form from live data; refresh it while untouched; lock it when the profile can't be edited.
    effect(() => {
      const c = this.ws.couple();
      const editable = this.ws.canEditProfile();
      if (!c) return;
      untracked(() => {
        let f = this.form();
        if (!f || !f.dirty) {
          f = createCoupleForm(c);
          this.form.set(f);
        }
        if (editable) f.enable({ emitEvent: false });
        else f.disable({ emitEvent: false });
      });
    });
  }

  protected reset(): void {
    const c = this.ws.couple();
    if (c) this.form.set(createCoupleForm(c));
  }

  protected async save(resubmit: boolean): Promise<void> {
    const f = this.form();
    const c = this.ws.couple();
    if (!f || !c) return;
    f.markAllAsTouched();
    if (f.invalid || this.busy()) return;
    if (resubmit && c.resubmittedAt && Date.now() - c.resubmittedAt.getTime() < 60 * 60 * 1000) {
      this.toast.info('You resubmitted recently. Please give the team a little time to review.');
      return;
    }
    this.busy.set(true);
    try {
      if (resubmit) {
        await this.family.resubmit(c, readCoupleForm(f));
        this.toast.success('Resubmitted — we’ll review it again soon.');
      } else {
        await this.couples.update(c, readCoupleForm(f));
        this.toast.success('Profile saved');
      }
      f.markAsPristine();
    } catch (err) {
      this.toast.error(
        errorCode(err) === 'permission-denied' ? 'Your profile can’t be changed right now. Contact the Naamkaran team.' : err,
      );
    } finally {
      this.busy.set(false);
    }
  }
}
