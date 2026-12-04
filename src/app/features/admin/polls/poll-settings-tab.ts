import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router } from '@angular/router';
import { effectiveStatus, Poll, PollSettings, PollStatus } from '../../../core/models/poll.model';
import { PollsService } from '../../../core/services/polls.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmService } from '../../../shared/components/confirm-dialog/confirm-dialog';
import { Workspace } from '../workspace';
import { createPollForm, PollForm, PollFormFields, readPollForm } from './poll-form';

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
  };
}

@Component({
  selector: 'app-poll-settings-tab',
  imports: [PollFormFields, MatButtonModule, MatIconModule, MatProgressSpinnerModule],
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
            <button mat-flat-button (click)="setStatus('open')"><mat-icon>lock_open</mat-icon> Reopen</button>
          }
        }
        }
      </div>
    </section>

    @if (form(); as f) {
      <section class="nk-card">
        <h3>Basics</h3>
        <app-poll-form-fields [form]="f" section="basics" />
        <h3 class="rules-h">Rules &amp; results</h3>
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
    .rules-h {
      margin-top: 12px;
    }
    .actions {
      justify-content: flex-end;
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
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);

  protected readonly busy = signal(false);
  protected readonly form = signal<PollForm | null>(null);
  protected readonly status = computed(() => effectiveStatus(this.poll()));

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
    // Read-only workspaces (couple not approved) see the settings but can't change them.
    effect(() => {
      const f = this.form();
      if (f && this.readonly()) f.disable({ emitEvent: false });
    });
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
