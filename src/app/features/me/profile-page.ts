import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { Relation, RELATION_LABELS, RELATIONS } from '../../core/models/relation.model';
import { AnalyticsService } from '../../core/services/analytics.service';
import { PrefsSync } from '../../core/services/prefs-sync.service';
import { PrefsService } from '../../core/services/prefs.service';
import { ToastService } from '../../core/services/toast.service';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { MyActivityService } from '../../core/services/my-activity.service';
import { ThemePicker } from '../../shared/components/theme-picker/theme-picker';
import { InitialsPipe } from '../../shared/pipes/initials.pipe';
import { AccountActions, maskEmail } from '../public/account-items';
import { toVoteView } from './vote-view';

/** The poller's account: identity, activity counts, appearance, switch account / sign out. */
@Component({
  selector: 'app-profile-page',
  imports: [
    RouterLink,
    ReactiveFormsModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatProgressSpinnerModule,
    MatIconModule,
    ThemePicker,
    InitialsPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (actions.auth.user(); as u) {
      <section class="profile-id" aria-label="Your account">
        <span class="avatar avatar-xl">
          @if (u.photoURL) {
            <img [src]="u.photoURL" alt="" referrerpolicy="no-referrer" />
          } @else {
            {{ u.displayName ?? u.email | initials }}
          }
        </span>
        <h1>{{ u.displayName || 'Your account' }}</h1>
        <p class="email">
          <span>{{ showEmail() ? u.email : mask(u.email) }}</span>
          <button mat-button type="button" class="show-btn" (click)="showEmail.set(!showEmail())" [attr.aria-pressed]="showEmail()">
            {{ showEmail() ? 'Hide' : 'Show' }}
          </button>
        </p>
        <p class="muted small google"><mat-icon aria-hidden="true">verified_user</mat-icon> Signed in with Google</p>
      </section>

      <div class="stat-row">
        <a class="stat nk-card" routerLink="/me/votes">
          <strong>{{ count(activity.votes()) }}</strong><span>{{ activity.votes()?.length === 1 ? 'vote' : 'votes' }}</span>
        </a>
        <a class="stat nk-card" routerLink="/me/suggestions">
          <strong>{{ count(activity.suggestions()) }}</strong><span>{{ activity.suggestions()?.length === 1 ? 'idea' : 'ideas' }}</span>
        </a>
        <a class="stat nk-card" routerLink="/me/votes">
          <strong>{{ wins() ?? '–' }}</strong><span>{{ wins() === 1 ? 'win' : 'wins' }} 🎉</span>
        </a>
      </div>

      <section class="nk-card profile-sec" aria-labelledby="family-h">
        <h2 id="family-h">How the family sees you</h2>
        <p class="muted small">Shown to the parents next to your picks on the polls you vote in from now on (and when you change a vote).</p>
        <div class="id-fields">
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Your name</mat-label>
            <input matInput [formControl]="idName" maxlength="60" [placeholder]="u.displayName ?? ''" />
            <mat-hint>Leave empty to use your Google name. e.g. “Nani (Asha)”</mat-hint>
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>You are the baby's… (optional)</mat-label>
            <mat-select [formControl]="idRelation">
              <mat-option [value]="null">Prefer not to say</mat-option>
              @for (r of relations; track r) {
                <mat-option [value]="r">{{ relationLabels[r] }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        </div>
        <mat-slide-toggle class="listed-toggle" [checked]="!!sync.identity()?.listed" (change)="setListed($event.checked)" [disabled]="sync.identity() === undefined">
          Show me in “who voted” lists
          <span class="t-hint">Only on polls where the family turned the list on. Your name and relation, never your picks. You can also choose when you vote.</span>
        </mat-slide-toggle>
        <div class="sec-actions">
          <button mat-flat-button type="button" (click)="saveIdentity()" [disabled]="savingId() || !idDirty()">
            @if (savingId()) {
              <mat-spinner diameter="16" strokeWidth="2.5" />
            }
            Save
          </button>
        </div>
      </section>

      <section class="nk-card profile-sec" aria-labelledby="appearance-h">
        <h2 id="appearance-h">Appearance</h2>
        <app-theme-picker />
        <p class="muted small">Auto follows your phone's light or dark setting.</p>
      </section>

      <section class="nk-card profile-sec" aria-labelledby="comfort-h">
        <h2 id="comfort-h">Text &amp; comfort</h2>
        <span class="sub" id="text-lbl">Text size</span>
        <mat-button-toggle-group
          class="seg"
          [value]="prefs.textSize()"
          (change)="prefs.update({ textSize: $event.value })"
          aria-labelledby="text-lbl"
          hideSingleSelectionIndicator
        >
          <mat-button-toggle value="md" aria-label="Standard text"><span class="aa aa-md">Aa</span> Standard</mat-button-toggle>
          <mat-button-toggle value="lg" aria-label="Large text"><span class="aa aa-lg">Aa</span> Large</mat-button-toggle>
          <mat-button-toggle value="xl" aria-label="Extra large text"><span class="aa aa-xl">Aa</span> Extra large</mat-button-toggle>
        </mat-button-toggle-group>
        <div class="toggles">
          <mat-slide-toggle [checked]="prefs.motion() === 'reduced'" (change)="prefs.update({ motion: $event.checked ? 'reduced' : 'system' })">
            Reduce motion
            <span class="t-hint">Fewer animations and no confetti</span>
          </mat-slide-toggle>
          <mat-slide-toggle [checked]="prefs.contrast()" (change)="prefs.update({ contrast: $event.checked })">
            High contrast
            <span class="t-hint">Darker text and stronger outlines</span>
          </mat-slide-toggle>
          <mat-slide-toggle [checked]="prefs.haptics()" (change)="prefs.update({ haptics: $event.checked })">
            Vibrate when I vote
            <span class="t-hint">On phones that support it</span>
          </mat-slide-toggle>
        </div>
        <p class="muted small">Saved on this device and to your account, so your other devices match.</p>
      </section>

      <details class="nk-card profile-sec privacy">
        <summary><mat-icon aria-hidden="true">lock</mat-icon><span>Your privacy</span><mat-icon class="chev" aria-hidden="true">expand_more</mat-icon></summary>
        <ul>
          <li>The parents of a poll (and the Naamkaran team) see your name, email and picks <strong>for that poll only</strong>.</li>
          <li>Other voters never see who you are. Live results show only totals.</li>
          <li>Names you suggest show your name to the parents.</li>
          <li>We use your Google account only so each person votes once.</li>
        </ul>
        @if (analytics.available) {
          <div class="toggles">
            <mat-slide-toggle [checked]="analytics.enabled()" (change)="analytics.setEnabled($event.checked)">
              Share anonymous usage stats
              <span class="t-hint">Which pages are used, never who you are. This device only.</span>
            </mat-slide-toggle>
          </div>
        }
        <p class="muted small">More in our <a routerLink="/privacy">Privacy policy</a>.</p>
      </details>

      <div class="profile-actions">
        <button mat-stroked-button type="button" (click)="actions.switchAccount()"><mat-icon>swap_horiz</mat-icon> Switch account</button>
        <button mat-button type="button" class="danger-text" (click)="actions.signOut()"><mat-icon>logout</mat-icon> Sign out</button>
      </div>
    }
  `,
})
export class ProfilePage {
  protected readonly actions = inject(AccountActions);
  protected readonly activity = inject(MyActivityService);
  protected readonly mask = maskEmail;
  protected readonly showEmail = signal(false);

  private readonly cards = toSignal(this.activity.voteCards$, { initialValue: undefined });
  /** Revealed polls where one of your picks became the name. */
  protected readonly wins = computed(() => {
    const cards = this.cards();
    if (!cards) return null;
    const now = Date.now();
    return cards.filter((c) => toVoteView(c, now, null).won).length;
  });

  protected readonly prefs = inject(PrefsService);
  protected readonly analytics = inject(AnalyticsService);
  protected readonly sync = inject(PrefsSync);
  private readonly toast = inject(ToastService);
  protected readonly relations = RELATIONS;
  protected readonly relationLabels = RELATION_LABELS;
  protected readonly idName = new FormControl('', { nonNullable: true, validators: Validators.maxLength(60) });
  protected readonly idRelation = new FormControl<Relation | null>(null);
  protected readonly savingId = signal(false);
  /** Bumps on form edits so idDirty() re-evaluates (form controls aren't signals). */
  private readonly idEdits = toSignal(this.idName.valueChanges, { initialValue: '' });
  private readonly idRelEdits = toSignal(this.idRelation.valueChanges, { initialValue: null });
  protected readonly idDirty = computed(() => {
    this.idEdits();
    this.idRelEdits();
    const saved = this.sync.identity();
    return (this.idName.value.trim() || '') !== (saved?.displayName ?? '') || (this.idRelation.value ?? null) !== (saved?.relation ?? null);
  });

  constructor() {
    // Fill the form once the saved identity arrives (and after each save).
    effect(() => {
      const saved = this.sync.identity();
      if (!saved) return;
      this.idName.setValue(saved.displayName ?? '');
      this.idRelation.setValue(saved.relation ?? null);
    });
  }

  protected async saveIdentity(): Promise<void> {
    this.savingId.set(true);
    try {
      await this.sync.saveIdentity({
        displayName: this.idName.value,
        relation: this.idRelation.value ?? undefined,
        listed: this.sync.identity()?.listed,
      });
      this.toast.success('Saved. The parents will see this on your next vote or change.');
    } catch (err) {
      this.toast.error(err, 'Couldn’t save. Please try again.');
    } finally {
      this.savingId.set(false);
    }
  }

  protected async setListed(listed: boolean): Promise<void> {
    const saved = this.sync.identity() ?? {};
    try {
      await this.sync.saveIdentity({ ...saved, listed });
      this.toast.success(listed ? 'You’ll be offered a place in “who voted” lists' : 'You won’t be listed on new votes');
    } catch (err) {
      this.toast.error(err, 'Couldn’t save. Please try again.');
    }
  }

  protected count(list: readonly unknown[] | null | undefined): string {
    return list ? String(list.length) : '–';
  }
}
