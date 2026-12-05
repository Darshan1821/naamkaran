import { COMMA, ENTER } from '@angular/cdk/keycodes';
import { ChangeDetectionStrategy, Component, computed, effect, inject, Injector, input, signal, untracked } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatChipInputEvent, MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatRadioModule } from '@angular/material/radio';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { RouterLink } from '@angular/router';
import { Couple, coupleDisplayName } from '../../core/models/couple.model';
import {
  AUTO_ADD,
  AUTO_ADD_LABELS,
  AutoAdd,
  CouplePrefs,
  DEFAULT_COUPLE_PREFS,
  defaultsFromSettings,
  MAX_BLOCKED,
  PollDefaults,
  PollDuration,
  settingsFromDefaults,
} from '../../core/models/family-prefs.model';
import { DEFAULT_POLL_SETTINGS, effectiveStatus, Poll } from '../../core/models/poll.model';
import { PollsService } from '../../core/services/polls.service';
import { VotesService } from '../../core/services/votes.service';
import { AnalyticsService } from '../../core/services/analytics.service';
import { BreadcrumbService } from '../../core/services/breadcrumb.service';
import { CouplesService } from '../../core/services/couples.service';
import { NotifyPrefs, PrefsSync } from '../../core/services/prefs-sync.service';
import { RevealService } from '../../core/services/reveal.service';
import { ToastService } from '../../core/services/toast.service';
import { errorCode } from '../../core/utils/error-messages';
import { nameKey } from '../../core/utils/name-utils';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { Skeleton } from '../../shared/components/skeleton/skeleton';
import { AdminStore, openAdminDialog } from '../admin/admin-store';
import { ApplyDialogData, ApplyRow, ApplyToPollsDialog, defaultsCandidates, planDefaults, planReveal } from './apply-to-polls';
import { createPollForm, PollForm, PollFormFields, readPollForm } from '../admin/polls/poll-form';
import { createRevealStyleForm, readRevealStyleForm, RevealStyleFields, RevealStyleForm } from '../admin/reveal/reveal-style-fields';
import { Workspace } from '../admin/workspace';

type Section = 'defaults' | 'suggestions' | 'reveal';

const DURATIONS: readonly { value: PollDuration; label: string }[] = [
  { value: 0, label: 'No end' },
  { value: 3, label: '3 days' },
  { value: 7, label: '1 week' },
  { value: 14, label: '2 weeks' },
];

/**
 * Family settings: defaults for new polls, suggestion handling, the reveal look, and (for the signed-in
 * parent) which alerts they want. The admin opens the same page per couple.
 */
@Component({
  selector: 'app-family-settings-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatButtonToggleModule,
    MatChipsModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatRadioModule,
    MatSlideToggleModule,
    PageHeader,
    Skeleton,
    PollFormFields,
    RevealStyleFields,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page settings-page">
      <app-page-header
        title="Settings"
        [subtitle]="ws.isAdmin && couple() ? 'Family settings for ' + name() : 'How your polls work, before you create them'"
        [eyebrow]="ws.isAdmin ? 'Couple' : 'Family portal'"
      />
      @if (couple() === undefined) {
        <app-skeleton variant="block" [count]="2" [height]="220" />
      } @else if (couple(); as c) {
        @if (!canEdit()) {
          <p class="banner"><mat-icon>lock</mat-icon> Settings are read-only while your profile is suspended.</p>
        }

        <a class="nk-card set-link" [routerLink]="ws.isAdmin ? ['/admin/couples', c.id] : '/family/profile'">
          <mat-icon aria-hidden="true">palette</mat-icon>
          <span class="grow">
            <strong>Poll page colour, pattern &amp; family details</strong>
            <span class="muted small">{{ ws.isAdmin ? 'On the couple page' : 'On Our profile' }}</span>
          </span>
          <mat-icon class="chev" aria-hidden="true">chevron_right</mat-icon>
        </a>
        <a class="nk-card set-link" [routerLink]="ws.isAdmin ? ['/admin/couples', c.id, 'guests'] : '/family/guests'">
          <mat-icon aria-hidden="true">how_to_reg</mat-icon>
          <span class="grow">
            <strong>Guest list</strong>
            <span class="muted small">Who can vote on invite-only polls, and requests to join</span>
          </span>
          <mat-icon class="chev" aria-hidden="true">chevron_right</mat-icon>
        </a>
        @if (!ws.isAdmin) {
          <a class="nk-card set-link" routerLink="/family/how-to">
            <mat-icon aria-hidden="true">smart_display</mat-icon>
            <span class="grow">
              <strong>How-to videos</strong>
              <span class="muted small">Register, create a poll, close it and reveal the name</span>
            </span>
            <mat-icon class="chev" aria-hidden="true">chevron_right</mat-icon>
          </a>
        }

        <section class="nk-card set-sec" aria-labelledby="def-h">
          <h2 id="def-h">New poll defaults</h2>
          <p class="muted small">Filled in when you create a poll. Each poll can still be changed on its Settings tab. When you save, you can also update polls that are still taking votes.</p>
          <div class="dur">
            <span class="lbl" id="dur-lbl">Poll length</span>
            <mat-button-toggle-group
              class="seg"
              [formControl]="duration"
              aria-labelledby="dur-lbl"
              hideSingleSelectionIndicator
            >
              @for (d of durations; track d.value) {
                <mat-button-toggle [value]="d.value">{{ d.label }}</mat-button-toggle>
              }
            </mat-button-toggle-group>
            @if (duration.value) {
              <p class="hint">Closes at 9 pm, {{ duration.value }} days after you publish.</p>
            }
          </div>
          @if (defaultsForm(); as f) {
            <app-poll-form-fields [form]="f" section="rules" />
          }
          @if (canEdit()) {
            <div class="sec-actions">
              <button mat-button type="button" (click)="resetSection('defaults')" [disabled]="!defaultsDirty()">Discard</button>
              <button mat-flat-button type="button" (click)="saveDefaults()" [disabled]="busy() === 'defaults' || !defaultsDirty() || !!defaultsForm()?.invalid">
                @if (busy() === 'defaults') {
                  <mat-spinner diameter="16" strokeWidth="2.5" />
                }
                Save defaults
              </button>
            </div>
          }
        </section>

        <section class="nk-card set-sec" aria-labelledby="sug-h">
          <h2 id="sug-h">Suggestions</h2>
          <p class="muted small">How name ideas from family are handled. This runs whenever one of you has the family portal open.</p>
          <span class="lbl" id="auto-lbl">Add suggestions to the ballot automatically</span>
          <mat-radio-group class="stack" [formControl]="autoAdd" aria-labelledby="auto-lbl">
            @for (a of autoAddOptions; track a.key) {
              <mat-radio-button [value]="a.key">{{ a.label }}</mat-radio-button>
            }
          </mat-radio-group>
          @if (autoAdd.value !== 'off') {
            <p class="hint">Names already on the ballot, and names you've declined below, are never added. Each one is noted in your activity log.</p>
          }

          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="blocked">
            <mat-label>Names you've decided against</mat-label>
            <mat-chip-grid #grid aria-label="Declined names" [disabled]="!canEdit()">
              @for (b of blocked(); track b) {
                <mat-chip-row (removed)="unblock(b)">
                  <span class="cap">{{ b }}</span>
                  <button matChipRemove [attr.aria-label]="'Remove ' + b"><mat-icon>cancel</mat-icon></button>
                </mat-chip-row>
              }
              <input
                placeholder="Type a name and press Enter"
                [matChipInputFor]="grid"
                [matChipInputSeparatorKeyCodes]="separators"
                (matChipInputTokenEnd)="block($event)"
                maxlength="40"
              />
            </mat-chip-grid>
            <mat-hint>Suggestions of these names are declined kindly (“Thank you! The parents have already decided on this one.”). Up to {{ maxBlocked }}.</mat-hint>
          </mat-form-field>
          @if (canEdit()) {
            <div class="sec-actions">
              <button mat-button type="button" (click)="resetSection('suggestions')" [disabled]="!suggestionsDirty()">Discard</button>
              <button mat-flat-button type="button" (click)="saveSuggestions()" [disabled]="busy() === 'suggestions' || !suggestionsDirty()">
                @if (busy() === 'suggestions') {
                  <mat-spinner diameter="16" strokeWidth="2.5" />
                }
                Save
              </button>
            </div>
          }
        </section>

        <section class="nk-card set-sec" aria-labelledby="rev-h">
          <h2 id="rev-h">Name reveal</h2>
          <p class="muted small">The look of the reveal page. New polls start with this; when you save, you can also update the polls you already have.</p>
          @if (revealForm(); as f) {
            <app-reveal-style-fields [form]="f" />
          }
          @if (canEdit()) {
            <div class="sec-actions">
              <button mat-button type="button" (click)="resetSection('reveal')" [disabled]="!revealDirty()">Discard</button>
              <button mat-flat-button type="button" (click)="saveReveal()" [disabled]="busy() === 'reveal' || !revealDirty() || !!revealForm()?.invalid">
                @if (busy() === 'reveal') {
                  <mat-spinner diameter="16" strokeWidth="2.5" />
                }
                Save
              </button>
            </div>
          }
        </section>

        @if (!ws.isAdmin) {
          <section class="nk-card set-sec" aria-labelledby="not-h">
            <h2 id="not-h">Notifications</h2>
            <p class="muted small">Shown in the bell at the top of the portal. These are just for you; your partner chooses their own.</p>
            <div class="toggles">
              <mat-slide-toggle [checked]="notify().newSuggestion" (change)="setNotify('newSuggestion', $event.checked)" [disabled]="!sync.loaded()">
                New name suggestions
                <span class="t-hint">Suggestions waiting for you to review</span>
              </mat-slide-toggle>
              <mat-slide-toggle [checked]="notify().everyVote" (change)="setNotify('everyVote', $event.checked)" [disabled]="!sync.loaded()">
                Every new vote
                <span class="t-hint">A count of votes since you last looked</span>
              </mat-slide-toggle>
              <mat-slide-toggle [checked]="notify().dailySummary" (change)="setNotify('dailySummary', $event.checked)" [disabled]="!sync.loaded()">
                Daily summary
                <span class="t-hint">Once a day when you open the portal: “7 new votes, 2 suggestions”</span>
              </mat-slide-toggle>
              <mat-slide-toggle [checked]="notify().closingSoon" (change)="setNotify('closingSoon', $event.checked)" [disabled]="!sync.loaded()">
                Poll closing soon
                <span class="t-hint">When an open poll closes within a day</span>
              </mat-slide-toggle>
            </div>
          </section>
        }

        <section class="nk-card set-sec" aria-labelledby="priv-h">
          <h2 id="priv-h">Privacy</h2>
          @if (analytics.available) {
            <div class="toggles">
              <mat-slide-toggle [checked]="analytics.enabled()" (change)="analytics.setEnabled($event.checked)">
                Share anonymous usage stats
                <span class="t-hint">Which pages are used, never who you are or your family's details. This device only.</span>
              </mat-slide-toggle>
            </div>
          }
          <p class="muted small">Read how we handle your family's data in our <a routerLink="/privacy">Privacy policy</a>.</p>
        </section>
      } @else {
        <p class="muted">We couldn't load these settings. Check your connection and reload.</p>
      }
    </div>
  `,
  styles: `
    .settings-page {
      max-width: 860px;
    }
    .set-link {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 56px;
      padding: 12px 16px;
      margin-bottom: 16px;
      color: inherit;
      text-decoration: none;
    }
    .set-link > mat-icon:first-child {
      color: var(--nk-gold-text);
    }
    .set-link .grow {
      display: flex;
      flex-direction: column;
    }
    .grow {
      flex: 1;
      min-width: 0;
    }
    .chev {
      color: var(--nk-ink-soft);
    }
    .set-sec {
      margin-bottom: 16px;
    }
    .set-sec h2 {
      margin: 0 0 4px;
      font-size: 1.25rem;
    }
    .set-sec > p.muted {
      margin: 0 0 12px;
    }
    .lbl {
      display: block;
      font-weight: 600;
      font-size: 0.9rem;
      margin-bottom: 6px;
    }
    .dur {
      margin: 4px 0 8px;
    }
    .seg {
      display: flex;
      flex-wrap: wrap;
      max-width: 100%;
      --mat-button-toggle-selected-state-background-color: color-mix(in srgb, var(--nk-marigold) 26%, var(--nk-surface));
      --mat-button-toggle-selected-state-text-color: var(--nk-ink);
    }
    .seg mat-button-toggle {
      flex: 1 1 auto;
    }
    .hint {
      margin: 6px 0 0;
      font-size: 0.8rem;
      color: var(--nk-ink-soft);
    }
    .stack {
      display: flex;
      flex-direction: column;
    }
    .blocked {
      width: 100%;
      margin-top: 16px;
    }
    .cap {
      text-transform: capitalize;
    }
    .sec-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 16px;
    }
    .toggles {
      display: grid;
      gap: 10px;
    }
    .toggles mat-slide-toggle {
      min-height: 48px;
    }
    .t-hint {
      display: block;
      font-size: 0.8rem;
      color: var(--nk-ink-soft);
    }
    .banner {
      display: flex;
      align-items: center;
      gap: 8px;
    }
  `,
})
export class SettingsPage {
  /** From the route: the admin's `couples/:coupleId/settings`, or the family shell's resolved couple. */
  readonly coupleId = input.required<string>();

  protected readonly ws = inject(Workspace);
  private readonly store = inject(AdminStore);
  private readonly couples = inject(CouplesService);
  private readonly revealSvc = inject(RevealService);
  private readonly toast = inject(ToastService);
  protected readonly analytics = inject(AnalyticsService);
  private readonly polls = inject(PollsService);
  private readonly votes = inject(VotesService);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  protected readonly sync = inject(PrefsSync);

  protected readonly durations = DURATIONS;
  protected readonly autoAddOptions = AUTO_ADD.map((key) => ({ key, label: AUTO_ADD_LABELS[key] }));
  protected readonly maxBlocked = MAX_BLOCKED;
  protected readonly separators = [ENTER, COMMA] as const;

  /** undefined = loading, null = not found. */
  protected readonly couple = computed<Couple | null | undefined>(() => {
    const list = this.store.couples();
    if (list === undefined) return undefined;
    return this.store.coupleById().get(this.coupleId()) ?? null;
  });
  protected readonly name = computed(() => {
    const c = this.couple();
    return c ? coupleDisplayName(c) : '';
  });
  protected readonly canEdit = computed(() => this.ws.isAdmin || this.ws.canEditProfile());
  private readonly prefs = computed<CouplePrefs>(() => this.couple()?.prefs ?? DEFAULT_COUPLE_PREFS);

  // ----- Forms (rebuilt from live data while untouched) -----
  protected readonly defaultsForm = signal<PollForm | null>(null);
  protected readonly duration = new FormControl<PollDuration>(0, { nonNullable: true });
  protected readonly autoAdd = new FormControl<AutoAdd>('off', { nonNullable: true });
  protected readonly blocked = signal<string[]>([]);
  private readonly blockedDirty = signal(false);
  protected readonly revealForm = signal<RevealStyleForm | null>(null);
  protected readonly busy = signal<Section | null>(null);
  /** Bumps on any form edit so the *Dirty() signals re-evaluate. */
  private readonly tick = signal(0);

  protected readonly defaultsDirty = computed(() => {
    this.tick();
    return !!this.defaultsForm()?.dirty || this.duration.dirty;
  });
  protected readonly suggestionsDirty = computed(() => {
    this.tick();
    return this.autoAdd.dirty || this.blockedDirty();
  });
  protected readonly revealDirty = computed(() => {
    this.tick();
    return !!this.revealForm()?.dirty;
  });
  protected readonly notify = this.sync.notify;

  constructor() {
    inject(BreadcrumbService).set(this.ws.isAdmin ? [{ label: 'Couples', link: '/admin/couples' }, { label: 'Settings' }] : [{ label: 'Settings' }]);
    this.duration.valueChanges.subscribe(() => this.bump());
    this.autoAdd.valueChanges.subscribe(() => this.bump());

    effect(() => {
      const c = this.couple();
      const editable = this.canEdit();
      if (!c) return;
      untracked(() => {
        const p = this.prefs();
        if (!this.defaultsForm() || !this.defaultsDirty()) this.loadSection('defaults', p);
        if (!this.suggestionsDirty()) this.loadSection('suggestions', p);
        if (!this.revealForm() || !this.revealDirty()) this.loadSection('reveal', p);
        for (const f of [this.defaultsForm(), this.revealForm(), this.duration, this.autoAdd]) {
          if (!f) continue;
          if (editable) f.enable({ emitEvent: false });
          else f.disable({ emitEvent: false });
        }
      });
    });
  }

  private bump(): void {
    this.tick.update((v) => v + 1);
  }

  private loadSection(section: Section, p: CouplePrefs): void {
    if (section === 'defaults') {
      const f = createPollForm(settingsFromDefaults({ ...p.defaults, durationDays: 0 }, DEFAULT_POLL_SETTINGS));
      f.valueChanges.subscribe(() => this.bump());
      this.defaultsForm.set(f);
      this.duration.reset(p.defaults.durationDays, { emitEvent: false });
    } else if (section === 'suggestions') {
      this.autoAdd.reset(p.suggestions.autoAdd, { emitEvent: false });
      this.blocked.set([...p.suggestions.blocked]);
      this.blockedDirty.set(false);
    } else {
      const f = createRevealStyleForm(p.reveal);
      f.valueChanges.subscribe(() => this.bump());
      this.revealForm.set(f);
    }
    this.bump();
  }

  protected resetSection(section: Section): void {
    this.loadSection(section, this.prefs());
  }

  protected block(e: MatChipInputEvent): void {
    const key = nameKey(e.value ?? '');
    e.chipInput.clear();
    if (key.length < 2) return;
    if (this.blocked().includes(key)) return;
    if (this.blocked().length >= MAX_BLOCKED) {
      this.toast.info(`You can decline up to ${MAX_BLOCKED} names.`);
      return;
    }
    this.blocked.update((list) => [...list, key]);
    this.blockedDirty.set(true);
  }

  protected unblock(key: string): void {
    this.blocked.update((list) => list.filter((k) => k !== key));
    this.blockedDirty.set(true);
  }

  protected async saveDefaults(): Promise<void> {
    const f = this.defaultsForm();
    if (!f || f.invalid) return;
    const defaults = defaultsFromSettings(readPollForm(f), this.duration.value);
    const ok = await this.save('defaults', { ...this.prefs(), defaults }, 'Updated the new poll defaults', () => {
      f.markAsPristine();
      this.duration.markAsPristine();
    });
    if (ok) await this.offerDefaults(defaults);
  }

  /** The family's own polls, once the family may change them (approved). */
  private myPolls(): Poll[] {
    const c = this.couple();
    if (!c || c.approvalStatus !== 'approved') return [];
    return (this.store.polls() ?? []).filter((p) => p.coupleId === c.id);
  }

  private async offerDefaults(d: PollDefaults): Promise<void> {
    const candidates = defaultsCandidates(this.myPolls());
    if (!candidates.length) return;
    // Polls with votes keep their voting rules; an unreadable count counts as "has votes".
    const counts = new Map<string, number>();
    await Promise.all(
      candidates.map((p) =>
        this.votes.countVotes(p.id).then(
          (n) => counts.set(p.id, n),
          () => undefined,
        ),
      ),
    );
    await this.offer(
      planDefaults(candidates, counts, d),
      'Update your current polls too?',
      'These polls are still taking votes. Closing dates, titles and names stay as they are.',
      (id, s) => this.polls.updateSettings(id, s),
    );
  }

  /** Lets the family pick polls, applies the change, and offers Undo. */
  private async offer<T>(rows: ApplyRow<T>[], title: string, intro: string, write: (id: string, v: T) => Promise<void>): Promise<void> {
    if (!rows.length) return;
    const data: ApplyDialogData = {
      title,
      intro,
      rows: rows.map((r) => ({ id: r.poll.id, title: r.poll.title, status: effectiveStatus(r.poll), note: r.note })),
    };
    const ref = openAdminDialog<ApplyToPollsDialog, ApplyDialogData, string[]>(this.dialog, this.injector, ApplyToPollsDialog, {
      data,
      width: '520px',
      autoFocus: 'dialog',
    });
    const ids = new Set((await firstValueFrom(ref.afterClosed())) ?? []);
    const chosen = rows.filter((r) => ids.has(r.poll.id));
    if (!chosen.length) return;
    const results = await Promise.allSettled(chosen.map((r) => write(r.poll.id, r.next)));
    const done = chosen.filter((_, i) => results[i].status === 'fulfilled');
    const failed = results.find((x): x is PromiseRejectedResult => x.status === 'rejected');
    if (failed) this.toast.error(failed.reason);
    if (!done.length) return;
    const undo = await this.toast.withAction(done.length === 1 ? 'Updated 1 poll' : `Updated ${done.length} polls`, 'Undo');
    if (!undo) return;
    try {
      await Promise.all(done.map((r) => write(r.poll.id, r.prev)));
      this.toast.success('Changes undone');
    } catch (err) {
      this.toast.error(err);
    }
  }

  protected async saveSuggestions(): Promise<void> {
    const suggestions = { autoAdd: this.autoAdd.value, blocked: this.blocked() };
    await this.save('suggestions', { ...this.prefs(), suggestions }, 'Updated how suggestions are handled', () => {
      this.autoAdd.markAsPristine();
      this.blockedDirty.set(false);
    });
  }

  protected async saveReveal(): Promise<void> {
    const f = this.revealForm();
    const c = this.couple();
    if (!f || f.invalid || !c) return;
    const reveal = readRevealStyleForm(f);
    const ok = await this.save('reveal', { ...this.prefs(), reveal }, 'Updated the name reveal look', () => f.markAsPristine());
    if (!ok) return;
    await this.offer(
      planReveal(this.myPolls(), reveal),
      'Use this reveal look on your polls too?',
      'Before the reveal, the whole look is updated. After it, only shagun and the blessings wall.',
      (id, r) => this.revealSvc.updateStyle(id, r),
    );
  }

  private async save(section: Section, prefs: CouplePrefs, summary: string, done: () => void): Promise<boolean> {
    const c = this.couple();
    if (!c || this.busy()) return false;
    this.busy.set(section);
    try {
      await this.couples.savePrefs(c, prefs, summary);
      done();
      this.bump();
      this.toast.success('Settings saved');
      return true;
    } catch (err) {
      this.toast.error(errorCode(err) === 'permission-denied' ? 'These settings can’t be changed right now.' : err);
      return false;
    } finally {
      this.busy.set(null);
    }
  }

  protected async setNotify(key: keyof NotifyPrefs, value: boolean): Promise<void> {
    try {
      await this.sync.saveNotify({ ...this.notify(), [key]: value });
      this.toast.success('Saved');
    } catch (err) {
      this.toast.error(err, 'Couldn’t save. Please try again.');
    }
  }
}
