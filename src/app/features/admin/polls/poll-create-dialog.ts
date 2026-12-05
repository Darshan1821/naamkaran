import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AnalyticsService } from '../../../core/services/analytics.service';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatStepperModule } from '@angular/material/stepper';
import { Baby } from '../../../core/models/baby.model';
import { Couple, coupleDisplayName } from '../../../core/models/couple.model';
import { DEFAULT_POLL_SETTINGS, NameGender, PollNameInput, PollStatus, VISIBILITY_LABELS } from '../../../core/models/poll.model';
import { PollsService } from '../../../core/services/polls.service';
import { ToastService } from '../../../core/services/toast.service';
import { formatDateTime } from '../../../core/utils/date-utils';
import { DEFAULT_POLL_DEFAULTS, settingsFromDefaults } from '../../../core/models/family-prefs.model';
import { SyllableChips } from '../../../shared/components/syllable-chips/syllable-chips';
import { NamesEditor } from './names-editor';
import { createPollForm, PollFormFields, readPollForm } from './poll-form';

export interface PollCreateData {
  couple: Couple;
  baby: Baby;
}

@Component({
  selector: 'app-poll-create-dialog',
  imports: [MatDialogModule, MatStepperModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule, PollFormFields, NamesEditor, SyllableChips],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>Create a poll</h2>
    <mat-dialog-content class="content">
      <p class="muted intro">For {{ coupleName }} · {{ data.baby.nickname || 'their little one' }}</p>
      <mat-stepper [linear]="true" #stepper [orientation]="'vertical'">
        <mat-step [stepControl]="basicsCtrl" label="Basics">
          <app-poll-form-fields [form]="form" section="basics" />
          <div class="step-actions">
            <button mat-flat-button matStepperNext type="button">Next</button>
          </div>
        </mat-step>
        <mat-step [stepControl]="form" label="Rules">
          @if (usingFamilyDefaults) {
            <p class="muted small defaults-hint">Filled in from your family settings. Changes here apply to this poll only.</p>
          }
          <app-poll-form-fields [form]="form" section="rules" />
          <div class="step-actions">
            <button mat-button matStepperPrevious type="button">Back</button>
            <button mat-flat-button matStepperNext type="button">Next</button>
          </div>
        </mat-step>
        <mat-step label="Names">
          <app-syllable-chips [syllables]="data.baby.finalSyllables" label="Traditional starting syllables" [compact]="true" />
          <app-names-editor [(names)]="names" [syllables]="data.baby.finalSyllables" [defaultGender]="defaultGender" />
          <div class="step-actions">
            <button mat-button matStepperPrevious type="button">Back</button>
            <button mat-flat-button matStepperNext type="button">Review</button>
          </div>
        </mat-step>
        <mat-step label="Review & publish">
          <dl class="review">
            <div><dt>Title</dt><dd>{{ settings().title }}</dd></div>
            @if (settings().message) {
              <div><dt>Welcome note</dt><dd>{{ settings().message }}</dd></div>
            }
            <div><dt>Opens</dt><dd>{{ settings().opensAt ? fmt(settings().opensAt) : 'As soon as you publish' }}</dd></div>
            <div><dt>Closes</dt><dd>{{ settings().closesAt ? fmt(settings().closesAt) : 'When you close it' }}</dd></div>
            <div><dt>Picks</dt><dd>{{ settings().minSelections }}–{{ settings().maxSelections }} per voter</dd></div>
            <div>
              <dt>Suggestions</dt>
              <dd>{{ settings().allowSuggestions ? 'Allowed (up to ' + settings().maxSuggestionsPerUser + ' each)' : 'Off' }}</dd>
            </div>
            <div><dt>Results</dt><dd>{{ visibility[settings().resultsVisibility] }} · {{ settings().resultsMode === 'full' ? 'Full leaderboard' : 'Top 3 only' }}</dd></div>
            <div><dt>Names</dt><dd>{{ names().length }}</dd></div>
          </dl>
          @if (names().length < settings().minSelections) {
            <p class="banner">You have fewer names than the minimum picks. Pollers won't be able to vote until you add more.</p>
          }
          <div class="step-actions">
            <button mat-button matStepperPrevious type="button">Back</button>
            <span class="spacer"></span>
            <button mat-stroked-button type="button" (click)="save('draft')" [disabled]="busy()">Save as draft</button>
            <button mat-flat-button type="button" (click)="save('open')" [disabled]="busy()">
              @if (busy()) {
                <mat-spinner diameter="18" />
              }
              Publish
            </button>
          </div>
        </mat-step>
      </mat-stepper>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancel</button>
    </mat-dialog-actions>
  `,
  styles: `
    .content {
      max-height: 78vh;
    }
    /* The step body clips overflow; give outlined fields' floating labels room at the top. */
    :host ::ng-deep .mat-vertical-content {
      padding-top: 10px;
    }
    .defaults-hint {
      margin: 0 0 8px;
    }
    .intro {
      margin: 0 0 8px;
    }
    .step-actions {
      display: flex;
      gap: 8px;
      align-items: center;
      margin-top: 16px;
    }
    .review {
      display: grid;
      gap: 6px;
      margin: 0 0 12px;
    }
    .review div {
      display: flex;
      gap: 12px;
    }
    .review dt {
      width: 110px;
      flex: none;
      color: var(--nk-ink-soft);
    }
    .review dd {
      margin: 0;
      white-space: pre-line;
    }
  `,
})
export class PollCreateDialog {
  protected readonly data = inject<PollCreateData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<PollCreateDialog, string>);
  private readonly polls = inject(PollsService);
  private readonly toast = inject(ToastService);
  private readonly analytics = inject(AnalyticsService);

  protected readonly coupleName = coupleDisplayName(this.data.couple);
  protected readonly visibility = VISIBILITY_LABELS;
  protected readonly fmt = formatDateTime;
  protected readonly defaultGender: NameGender =
    this.data.baby.sex === 'male' ? 'boy' : this.data.baby.sex === 'female' ? 'girl' : 'unisex';

  /** The family's defaults (Settings page) seed the rules; otherwise the app defaults. */
  protected readonly form = createPollForm(
    settingsFromDefaults(this.data.couple.prefs?.defaults ?? DEFAULT_POLL_DEFAULTS, {
      ...DEFAULT_POLL_SETTINGS,
      message: `Help us choose a name for our little one! Pick your favourites — names starting with ${this.data.baby.finalSyllables.join(', ')} are traditional for our baby.`,
    }),
  );
  protected readonly usingFamilyDefaults = !!this.data.couple.prefs;
  protected readonly basicsCtrl = this.form.controls.title;
  protected readonly names = signal<PollNameInput[]>([]);
  protected readonly busy = signal(false);
  private readonly formVersion = signal(0);
  protected readonly settings = computed(() => {
    this.formVersion();
    return readPollForm(this.form);
  });

  constructor() {
    this.form.valueChanges.subscribe(() => this.formVersion.update((v) => v + 1));
  }

  protected async save(status: PollStatus): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.toast.error('Please fix the highlighted fields first.');
      return;
    }
    this.busy.set(true);
    try {
      const id = await this.polls.createPoll(this.data.couple, this.data.baby, readPollForm(this.form), this.names(), status);
      if (status === 'open') this.analytics.event('poll_published');
      this.toast.success(status === 'open' ? 'Poll published 🎉' : 'Poll saved as draft');
      this.ref.close(id);
    } catch (err) {
      this.toast.error(err);
    } finally {
      this.busy.set(false);
    }
  }
}
