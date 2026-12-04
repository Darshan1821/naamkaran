import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { catchError, of, switchMap } from 'rxjs';
import { Couple, MAX_OWNERS } from '../../core/models/couple.model';
import { Invite } from '../../core/models/family.model';
import { AuthService } from '../../core/services/auth.service';
import { FamilyService, INVITE_DAYS, InviteError } from '../../core/services/family.service';
import { ToastService } from '../../core/services/toast.service';
import { formatDateTime } from '../../core/utils/date-utils';
import { ConfirmService } from '../../shared/components/confirm-dialog/confirm-dialog';
import { Workspace } from '../admin/workspace';

type InviteState = 'active' | 'used' | 'expired';

/** People who manage a couple, plus one-time invite links to add a partner (or hand an admin-created couple over). */
@Component({
  selector: 'app-co-owners-card',
  imports: [MatButtonModule, MatIconModule, MatTooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="nk-card">
      <div class="row">
        <h3 class="spacer">{{ ws.isAdmin ? 'Family accounts' : 'Who manages this profile' }}</h3>
        @if (canInvite()) {
          <button mat-stroked-button (click)="create()" [disabled]="busy()">
            <mat-icon>person_add</mat-icon> {{ ws.isAdmin ? 'Hand-over invite' : 'Invite partner' }}
          </button>
        }
      </div>

      @if (couple().ownerEmails.length) {
        <ul class="people">
          @for (e of couple().ownerEmails; track e) {
            <li>
              <mat-icon>account_circle</mat-icon>
              <span class="spacer">{{ e }}</span>
              @if (e === myEmail()) {
                <span class="tag">You</span>
              }
            </li>
          }
        </ul>
      } @else {
        <p class="muted small">
          No Google account manages this family yet. Create a hand-over invite and send it to the parents so they can run
          their own polls.
        </p>
      }
      @if (!ws.isAdmin) {
        <p class="muted small">
          Up to {{ max }} people can manage your family. Each invite link works once and expires after {{ days }} days.
        </p>
      }

      @if (invites().length) {
        <h4>Invite links</h4>
        <ul class="invites">
          @for (i of invites(); track i.invite.id) {
            <li>
              <mat-icon>{{ i.state === 'used' ? 'how_to_reg' : i.state === 'expired' ? 'timer_off' : 'link' }}</mat-icon>
              <span class="spacer small">
                @switch (i.state) {
                  @case ('used') { Used by {{ i.invite.usedByEmail }} }
                  @case ('expired') { Expired {{ fmt(i.invite.expiresAt) }} }
                  @default { Active until {{ fmt(i.invite.expiresAt) }} }
                }
              </span>
              @if (i.state === 'active') {
                <button mat-icon-button (click)="copy(i.invite)" matTooltip="Copy link" aria-label="Copy invite link"><mat-icon>content_copy</mat-icon></button>
                <a mat-icon-button [href]="whatsapp(i.invite)" target="_blank" rel="noopener" matTooltip="Send on WhatsApp" aria-label="Send on WhatsApp"><mat-icon>chat</mat-icon></a>
              }
              @if (i.state !== 'used' && canInvite()) {
                <button mat-icon-button (click)="revoke(i.invite)" matTooltip="Delete link" aria-label="Delete invite link"><mat-icon>delete</mat-icon></button>
              }
            </li>
          }
        </ul>
      }
    </section>
  `,
  styles: `
    h3,
    h4 {
      margin: 0;
    }
    h4 {
      margin-top: 12px;
      font-size: 0.9rem;
    }
    .people,
    .invites {
      list-style: none;
      margin: 10px 0 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    li {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 40px;
    }
    li mat-icon {
      color: var(--nk-ink-soft);
    }
  `,
})
export class CoOwnersCard {
  readonly couple = input.required<Couple>();

  protected readonly ws = inject(Workspace);
  private readonly auth = inject(AuthService);
  private readonly family = inject(FamilyService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly max = MAX_OWNERS;
  protected readonly days = INVITE_DAYS;
  protected readonly fmt = formatDateTime;
  protected readonly busy = signal(false);
  protected readonly myEmail = computed(() => (this.auth.user()?.email ?? '').toLowerCase());

  private readonly raw = toSignal(
    toObservable(computed(() => this.couple().id)).pipe(
      switchMap((id) => this.family.invitesFor$(id).pipe(catchError(() => of([] as Invite[])))),
    ),
    { initialValue: [] as Invite[] },
  );

  protected readonly invites = computed(() => {
    const now = Date.now();
    return this.raw()
      .map((invite) => {
        const state: InviteState = invite.usedBy
          ? 'used'
          : invite.expiresAt && invite.expiresAt.getTime() <= now
            ? 'expired'
            : 'active';
        return { invite, state };
      })
      .sort((a, b) => (b.invite.createdAt?.getTime() ?? Date.now()) - (a.invite.createdAt?.getTime() ?? Date.now()));
  });

  protected readonly canInvite = computed(
    () => this.ws.canEditProfile() && this.couple().ownerUids.length < MAX_OWNERS,
  );

  protected async create(): Promise<void> {
    const user = this.auth.user();
    if (!user) return;
    this.busy.set(true);
    try {
      const id = await this.family.createInvite(this.couple(), user);
      await this.copyText(this.family.inviteUrl(id), 'Invite link created and copied — send it to your partner.');
    } catch (err) {
      this.toast.error(err instanceof InviteError ? err.message : err);
    } finally {
      this.busy.set(false);
    }
  }

  protected copy(i: Invite): Promise<void> {
    return this.copyText(this.family.inviteUrl(i.id), 'Invite link copied');
  }

  protected whatsapp(i: Invite): string {
    const text = `Join our baby-naming page on Naamkaran so we can run the poll together: ${this.family.inviteUrl(i.id)}`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }

  protected async revoke(i: Invite): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Delete this invite link?',
      message: 'Anyone holding the link will no longer be able to join.',
      confirmText: 'Delete link',
      danger: true,
    });
    if (!ok) return;
    try {
      await this.family.revokeInvite(i);
      this.toast.success('Invite link deleted');
    } catch (err) {
      this.toast.error(err);
    }
  }

  private async copyText(text: string, message: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      this.toast.success(message);
    } catch {
      this.toast.info(text, 'Close');
    }
  }
}
