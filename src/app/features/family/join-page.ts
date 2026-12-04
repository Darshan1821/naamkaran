import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { Invite } from '../../core/models/family.model';
import { AuthService } from '../../core/services/auth.service';
import { FamilyService, InviteError } from '../../core/services/family.service';
import { ToastService } from '../../core/services/toast.service';
import { formatDateTime } from '../../core/utils/date-utils';
import { friendlyError } from '../../core/utils/error-messages';
import { SignInCard } from '../poller/components/sign-in-card';

type JoinState =
  | { kind: 'signed-out' }
  | { kind: 'loading' }
  | { kind: 'ready'; invite: Invite }
  | { kind: 'already-owner'; sameCouple: boolean }
  | { kind: 'problem'; message: string };

/** /family/join/:token — accept a co-owner invite with Google. */
@Component({
  selector: 'app-join-page',
  imports: [RouterLink, MatButtonModule, MatIconModule, MatProgressSpinnerModule, SignInCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="join hero-bg hero-bg-center">
      <section class="card nk-card" animate.enter="enter-up">
        <img src="favicon.svg" alt="" width="40" height="40" />
        @switch (state().kind) {
          @case ('signed-out') {
            <h1>You're invited</h1>
            <p class="muted">Sign in with Google to help manage a family's baby-naming poll.</p>
            <app-sign-in-card heading="Sign in to accept" note="Use the Google account you want to manage the poll with." />
          }
          @case ('loading') {
            <div class="ghost" aria-busy="true" aria-label="Loading invite">
              <span class="skeleton" style="width: 60%; height: 28px"></span>
              <span class="skeleton" style="width: 85%; height: 14px"></span>
              <span class="skeleton" style="width: 100%; height: 46px; border-radius: 999px"></span>
            </div>
          }
          @case ('ready') {
            @if (invite(); as i) {
              <h1>Join {{ i.coupleDisplayName }}</h1>
              <p class="muted">
                {{ i.createdByEmail }} invited you to manage their babies, polls and name suggestions together.
                The link expires {{ fmt(i.expiresAt) }}.
              </p>
              <p class="small">Signed in as <strong>{{ auth.user()?.email }}</strong></p>
              <button mat-flat-button (click)="accept(i)" [disabled]="busy()">
                @if (busy()) {
                  <mat-spinner diameter="18" />
                }
                Join this family
              </button>
            }
          }
          @case ('already-owner') {
            <h1>{{ sameCouple() ? 'You’re already in' : 'This account already manages a family' }}</h1>
            <p class="muted">
              @if (sameCouple()) {
                This Google account already manages this family.
              } @else {
                Each Google account can manage one family. Sign in with a different Google account to accept this invite.
              }
            </p>
            <a mat-flat-button routerLink="/family/overview">Open my family portal</a>
          }
          @case ('problem') {
            <h1>This link can't be used</h1>
            <p class="muted">{{ problem() }}</p>
            <a mat-button routerLink="/family">Go to Naamkaran for families</a>
          }
        }
      </section>
    </main>
  `,
  styles: `
    .ghost {
      display: flex;
      flex-direction: column;
      gap: 12px;
      width: 100%;
    }
    .join {
      min-height: 100dvh;
      display: grid;
      place-items: center;
      padding: 24px 16px;
    }
    .card {
      width: 100%;
      max-width: 480px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      text-align: center;
    }
    h1 {
      margin: 0;
    }
  `,
})
export class JoinPage {
  readonly token = input.required<string>();

  protected readonly auth = inject(AuthService);
  private readonly family = inject(FamilyService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  protected readonly fmt = formatDateTime;
  protected readonly busy = signal(false);
  protected readonly state = signal<JoinState>({ kind: 'loading' });

  protected invite(): Invite | null {
    const s = this.state();
    return s.kind === 'ready' ? s.invite : null;
  }

  protected sameCouple(): boolean {
    const s = this.state();
    return s.kind === 'already-owner' && s.sameCouple;
  }

  protected problem(): string {
    const s = this.state();
    return s.kind === 'problem' ? s.message : '';
  }

  constructor() {
    effect(() => {
      const ready = this.auth.ready();
      const google = this.auth.isGoogleUser();
      const user = this.auth.user();
      const token = this.token();
      if (!ready) return;
      untracked(() => {
        if (!google || !user) this.state.set({ kind: 'signed-out' });
        else void this.load(user.uid, token);
      });
    });
  }

  private async load(uid: string, token: string): Promise<void> {
    this.state.set({ kind: 'loading' });
    try {
      const [invite, owner] = await Promise.all([this.family.getInvite(token), this.family.getOwner(uid)]);
      if (!invite) {
        this.state.set({ kind: 'problem', message: 'The invite link is invalid or was deleted. Ask for a new one.' });
      } else if (owner) {
        this.state.set({ kind: 'already-owner', sameCouple: owner.coupleId === invite.coupleId });
      } else if (invite.usedBy) {
        this.state.set({ kind: 'problem', message: 'This invite link has already been used. Ask for a new one.' });
      } else if (invite.expiresAt && invite.expiresAt.getTime() <= Date.now()) {
        this.state.set({ kind: 'problem', message: 'This invite link has expired. Ask for a new one.' });
      } else {
        this.state.set({ kind: 'ready', invite });
      }
    } catch (err) {
      this.state.set({ kind: 'problem', message: friendlyError(err) });
    }
  }

  protected async accept(invite: Invite): Promise<void> {
    const user = this.auth.user();
    if (!user) return;
    this.busy.set(true);
    try {
      await this.family.acceptInvite(invite, user);
      this.toast.success(`Welcome to ${invite.coupleDisplayName}!`);
      await this.router.navigateByUrl('/family/overview');
    } catch (err) {
      this.toast.error(err instanceof InviteError ? err.message : err);
    } finally {
      this.busy.set(false);
    }
  }
}
