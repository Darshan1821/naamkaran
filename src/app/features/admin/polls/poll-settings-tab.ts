import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { AnalyticsService } from '../../../core/services/analytics.service';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { effectiveStatus, Poll, PollSettings, PollStatus } from '../../../core/models/poll.model';
import { PollsService } from '../../../core/services/polls.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmService } from '../../../shared/components/confirm-dialog/confirm-dialog';
import { Workspace } from '../workspace';
import { differencesFromDefaults, PollDefaults, settingsFromDefaults } from '../../../core/models/family-prefs.model';
import { AdminStore } from '../admin-store';
import { PollCoverCard } from './poll-cover-card';
import { createPollForm, patchPollRules, PollForm, PollFormFields, readPollForm } from './poll-form';

function settingsOf(p: Poll): PollSettings {
  return {
    title: p.title,
    message: p.message ?? '',
    opensAt: p.opensAt,
    closesAt: p.closesAt,
    minSelections: p.minSelections,
    maxSelections: p.maxSelections,
    allowSuggestions: p.allowSuggestions,
    maxSuggestionsPerUser: p.maxSuggestionsPerUser,
    resultsVisibility: p.resultsVisibility,
    resultsMode: p.resultsMode,
    display: p.display,
    allowVoteChange: p.allowVoteChange,
    requireMeaning: p.requireMeaning,
    language: p.language,
  };
}

@Component({
  selector: 'app-poll-settings-tab',
  imports: [PollFormFields, PollCoverCard, RouterLink, MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="nk-card">
      <h3>Status</h3>
      <p class="muted small">
        Currently <span [class]="'status-chip ' + status()">{{ status() }}</span>
        @if (poll().status === 'open' && status() === 'closed') { (closing time has passed) }
      </p>
      <div class="row">
        @if (!readonly()) {
        @switch (status()) {
          @case ('draft') {
            <button mat-flat-button (click)="setStatus('open')"><mat-icon>publish</mat-icon> Publish (open)</button>
          }
          @case ('open') {
            <button mat-flat-button (click)="setStatus('closed')"><mat-icon>lock</mat-icon> Close poll</button>
            <button mat-button (click)="setStatus('draft')">Back to draft</button>
          }
          @case ('closed') {
            @if (poll().revealStatus === 'none') {
              <button mat-flat-button (click)="setStatus('open')"><mat-icon>lock_open</mat-icon> Reopen</button>
            }
          }
        }
        }
      </div>
      @if (status() === 'closed' && poll().revealStatus !== 'none') {
        <p class="reveal-lock muted small">
          <mat-icon aria-hidden="true">celebration</mat-icon>
          <span>
            The name is {{ poll().revealStatus === 'revealed' ? 'revealed' : 'scheduled to be revealed' }}, so voting stays closed.
            @if (!readonly()) { To reopen the poll, undo the reveal in the <a [routerLink]="[]" [queryParams]="{ tab: 'reveal' }" queryParamsHandling="merge">Reveal tab</a> first. }
          </span>
        </p>
      }
    </section>

    <app-poll-cover-card [poll]="poll()" [readonly]="readonly()" />

    @if (form(); as f) {
      <section class="nk-card">
        <h3>Basics</h3>
        <app-poll-form-fields [form]="f" section="basics" />
        <h3 class="rules-h">Rules &amp; results</h3>
        @if (familyDefaults(); as d) {
          @if (diffs().length) {
            <div class="defaults-note differs">
              <mat-icon aria-hidden="true">tune</mat-icon>
              <span class="grow">Custom for this poll: {{ diffs().join(', ') }}.</span>
              @if (!readonly()) {
                <button mat-button type="button" (click)="useDefaults(d)">Use family defaults</button>
              }
            </div>
          } @else {
            <div class="defaults-note"><mat-icon aria-hidden="true">check_circle</mat-icon><span class="grow">Matches your family defaults.</span></div>
          }
        }
        <app-poll-form-fields [form]="f" section="rules" />
        @if (!readonly()) {
        <div class="row actions">
          <button mat-button (click)="reset()" [disabled]="!f.dirty">Discard changes</button>
          <button mat-flat-button (click)="save()" [disabled]="busy() || f.invalid || !f.dirty">
            @if (busy()) {
              <mat-spinner diameter="18" />
            }
            Save settings
          </button>
        </div>
        }
      </section>
    }

    @if (!readonly()) {
      <section class="nk-card danger-zone">
        <h3>Danger zone</h3>
        <p class="muted small">Deleting a poll removes its names, votes, suggestions and reveal. This can't be undone.</p>
        <button mat-stroked-button class="danger" (click)="remove()"><mat-icon>delete</mat-icon> Delete poll</button>
      </section>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .reveal-lock {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      margin: 8px 0 0;
    }
    .reveal-lock mat-icon {
      font-size: 20px;
      width: 20px;
      height: 20px;
      flex: none;
    }
    .rules-h {
      margin-top: 12px;
    }
    .actions {
      justify-content: flex-end;
    }
    .defaults-note {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      margin: 4px 0 8px;
      padding: 8px 12px;
      border-radius: 12px;
      background: var(--nk-surface-2);
      font-size: 0.875rem;
    }
    .defaults-note.differs {
      background: color-mix(in srgb, var(--nk-marigold) 16%, transparent);
    }
    .defaults-note mat-icon {
      font-size: 20px;
      width: 20px;
      height: 20px;
      color: var(--nk-ink-soft);
    }
    .grow {
      flex: 1 1 200px;
    }
    .danger-zone {
      border-color: color-mix(in srgb, var(--mat-sys-error) 40%, transparent);
    }
    .danger {
      color: var(--mat-sys-error);
    }
  `,
})
export class PollSettingsTab {
  readonly poll = input.required<Poll>();
  readonly readonly = input(false);
  private readonly ws = inject(Workspace);
  private readonly polls = inject(PollsService);
  private readonly toast = inject(ToastService);
  private readonly analytics = inject(AnalyticsService);
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);

  protected readonly busy = signal(false);
  protected readonly form = signal<PollForm | null>(null);
  protected readonly status = computed(() => effectiveStatus(this.poll()));
  private readonly store = inject(AdminStore);
  /** Bumps on every edit of the current form (forms aren't signals). */
  private readonly formTick = signal(0);
  /** The family's saved defaults, if they have set any. */
  protected readonly familyDefaults = computed(() => this.store.coupleById().get(this.poll().coupleId)?.prefs?.defaults ?? null);
  protected readonly diffs = computed(() => {
    this.formTick();
    const f = this.form();
    const d = this.familyDefaults();
    return f && d ? differencesFromDefaults(readPollForm(f), d) : [];
  });

  constructor() {
    // Build the form once, and refresh it from live data while the admin hasn't edited it.
    effect(() => {
      const p = this.poll();
      untracked(() => {
        const f = this.form();
        if (!f) this.form.set(createPollForm(settingsOf(p)));
        else if (!f.dirty) this.form.set(createPollForm(settingsOf(p)));
      });
    });
    effect((onCleanup) => {
      const f = this.form();
      if (!f) return;
      const sub = f.valueChanges.subscribe(() => this.formTick.update((v) => v + 1));
      onCleanup(() => sub.unsubscribe());
    });
    // Read-only workspaces (couple not approved) see the settings but can't change them.
    effect(() => {
      const f = this.form();
      if (f && this.readonly()) f.disable({ emitEvent: false });
    });
  }

  protected useDefaults(d: PollDefaults): void {
    const f = this.form();
    if (!f) return;
    const current = readPollForm(f);
    patchPollRules(f, settingsFromDefaults({ ...d, durationDays: 0 }, current));
    this.toast.info('Family defaults applied. Save to keep them.');
  }

  protected reset(): void {
    this.form.set(createPollForm(settingsOf(this.poll())));
  }

  protected async save(): Promise<void> {
    const f = this.form();
    if (!f || f.invalid) return;
    this.busy.set(true);
    try {
      await this.polls.updateSettings(this.poll().id, readPollForm(f));
      f.markAsPristine();
      this.toast.success('Settings saved');
    } catch (err) {
      this.toast.error(err);
    } finally {
      this.busy.set(false);
    }
  }

  protected async setStatus(status: PollStatus): Promise<void> {
    const p = this.poll();
    // A revealed (or scheduled) name is final: undo the reveal before voting can start again.
    if (status !== 'closed' && p.revealStatus !== 'none') return;
    // Reopening a poll whose closing time has passed clears the closing time.
    const pastClose = !!p.closesAt && p.closesAt.getTime() <= Date.now();
    if (status === 'closed') {
      const ok = await this.confirm.confirm({
        title: 'Close this poll?',
        message: 'Pollers will no longer be able to vote or suggest names. You can reopen it later.',
        confirmText: 'Close poll',
      });
      if (!ok) return;
    }
    try {
      await this.polls.setStatus(p.id, status, status === 'open' && pastClose);
      if (status === 'open' && p.status === 'draft') this.analytics.event('poll_published');
      this.toast.success(status === 'open' ? 'Poll is open 🎉' : status === 'closed' ? 'Poll closed' : 'Poll moved to draft');
    } catch (err) {
      this.toast.error(err);
    }
  }

  protected async remove(): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Delete this poll?',
      message: 'All names, votes, suggestions and the reveal will be permanently deleted.',
      confirmText: 'Delete poll',
      danger: true,
      requireText: 'delete',
    });
    if (!ok) return;
    try {
      await this.polls.deletePoll(this.poll());
      this.toast.success('Poll deleted');
      await this.router.navigateByUrl(this.ws.pollsLink());
    } catch (err) {
      this.toast.error(err);
    }
  }
}
