import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTimepickerModule } from '@angular/material/timepicker';
import {
  NAME_ORDER_LABELS,
  NAME_ORDERS,
  NameOrder,
  POLL_LANGUAGE_LABELS,
  POLL_LANGUAGES,
  PollAccess,
  PollLanguage,
  PollSettings,
  ResultsMode,
  ResultsVisibility,
  VISIBILITY_LABELS,
} from '../../../core/models/poll.model';
import { combineDateTime } from '../../../core/utils/date-utils';

export type PollForm = FormGroup<{
  title: FormControl<string>;
  message: FormControl<string>;
  opensDate: FormControl<Date | null>;
  opensTime: FormControl<Date | null>;
  closesDate: FormControl<Date | null>;
  closesTime: FormControl<Date | null>;
  minSelections: FormControl<number>;
  maxSelections: FormControl<number>;
  allowSuggestions: FormControl<boolean>;
  maxSuggestionsPerUser: FormControl<number>;
  resultsVisibility: FormControl<ResultsVisibility>;
  resultsMode: FormControl<ResultsMode>;
  showDob: FormControl<boolean>;
  showRashi: FormControl<boolean>;
  showMessage: FormControl<boolean>;
  showVoterCount: FormControl<boolean>;
  showWhoVoted: FormControl<boolean>;
  showMeaning: FormControl<boolean>;
  showOrigin: FormControl<boolean>;
  showGender: FormControl<boolean>;
  nameOrder: FormControl<NameOrder>;
  allowVoteChange: FormControl<boolean>;
  requireMeaning: FormControl<boolean>;
  language: FormControl<PollLanguage | null>;
  access: FormControl<PollAccess>;
  reactions: FormControl<boolean>;
}>;

function crossValidator(group: AbstractControl): ValidationErrors | null {
  const g = group as PollForm;
  const errors: ValidationErrors = {};
  const v = g.getRawValue();
  if (v.maxSelections < v.minSelections) errors['minMax'] = true;
  const opens = combineDateTime(v.opensDate, v.opensTime);
  const closes = combineDateTime(v.closesDate, v.closesTime);
  if (opens && closes && closes <= opens) errors['closeBeforeOpen'] = true;
  return Object.keys(errors).length ? errors : null;
}

export function createPollForm(s: PollSettings): PollForm {
  const nn = { nonNullable: true } as const;
  return new FormGroup(
    {
      title: new FormControl(s.title, { ...nn, validators: [Validators.required, Validators.maxLength(80)] }),
      message: new FormControl(s.message, { ...nn, validators: Validators.maxLength(500) }),
      opensDate: new FormControl<Date | null>(s.opensAt),
      opensTime: new FormControl<Date | null>(s.opensAt),
      closesDate: new FormControl<Date | null>(s.closesAt),
      closesTime: new FormControl<Date | null>(s.closesAt),
      minSelections: new FormControl(s.minSelections, { ...nn, validators: [Validators.required, Validators.min(1), Validators.max(50)] }),
      maxSelections: new FormControl(s.maxSelections, { ...nn, validators: [Validators.required, Validators.min(1), Validators.max(50)] }),
      allowSuggestions: new FormControl(s.allowSuggestions, nn),
      maxSuggestionsPerUser: new FormControl(s.maxSuggestionsPerUser, {
        ...nn,
        validators: [Validators.required, Validators.min(1), Validators.max(20)],
      }),
      resultsVisibility: new FormControl<ResultsVisibility>(s.resultsVisibility, nn),
      resultsMode: new FormControl<ResultsMode>(s.resultsMode, nn),
      showDob: new FormControl(s.display.showDob, nn),
      showRashi: new FormControl(s.display.showRashi, nn),
      showMessage: new FormControl(s.display.showMessage, nn),
      showVoterCount: new FormControl(s.display.showVoterCount, nn),
      showWhoVoted: new FormControl(s.display.showWhoVoted, nn),
      showMeaning: new FormControl(s.display.showMeaning, nn),
      showOrigin: new FormControl(s.display.showOrigin, nn),
      showGender: new FormControl(s.display.showGender, nn),
      nameOrder: new FormControl<NameOrder>(s.display.nameOrder, nn),
      allowVoteChange: new FormControl(s.allowVoteChange, nn),
      requireMeaning: new FormControl(s.requireMeaning, nn),
      language: new FormControl<PollLanguage | null>(s.language),
      access: new FormControl<PollAccess>(s.access, nn),
      reactions: new FormControl(s.reactions, nn),
    },
    { validators: crossValidator },
  );
}

export function readPollForm(form: PollForm): PollSettings {
  const v = form.getRawValue();
  return {
    title: v.title,
    message: v.message,
    opensAt: combineDateTime(v.opensDate, v.opensTime),
    closesAt: combineDateTime(v.closesDate, v.closesTime),
    minSelections: Number(v.minSelections),
    maxSelections: Number(v.maxSelections),
    allowSuggestions: v.allowSuggestions,
    maxSuggestionsPerUser: Number(v.maxSuggestionsPerUser),
    resultsVisibility: v.resultsVisibility,
    resultsMode: v.resultsMode,
    display: {
      showDob: v.showDob,
      showRashi: v.showRashi,
      showMessage: v.showMessage,
      showVoterCount: v.showVoterCount,
      showWhoVoted: v.showWhoVoted,
      showMeaning: v.showMeaning,
      showOrigin: v.showOrigin,
      showGender: v.showGender,
      nameOrder: v.nameOrder,
    },
    allowVoteChange: v.allowVoteChange,
    requireMeaning: v.requireMeaning,
    language: v.language,
    access: v.access,
    reactions: v.reactions,
  };
}

/** Sets the rules part of the form (not title, message or dates), e.g. from the family defaults. */
export function patchPollRules(form: PollForm, s: PollSettings): void {
  form.patchValue({
    minSelections: s.minSelections,
    maxSelections: s.maxSelections,
    allowSuggestions: s.allowSuggestions,
    maxSuggestionsPerUser: s.maxSuggestionsPerUser,
    resultsVisibility: s.resultsVisibility,
    resultsMode: s.resultsMode,
    ...s.display,
    allowVoteChange: s.allowVoteChange,
    requireMeaning: s.requireMeaning,
  });
  form.markAsDirty();
}

/** Form fields for the poll "Basics" or "Rules" section. */
@Component({
  selector: 'app-poll-form-fields',
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatDatepickerModule,
    MatTimepickerModule,
    MatSlideToggleModule,
    MatRadioModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [formGroup]="form()">
      @if (section() === 'basics') {
        <div class="form-grid">
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="span-all">
            <mat-label>Title</mat-label>
            <input matInput formControlName="title" maxlength="80" />
            <mat-error>A title is required</mat-error>
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="span-all">
            <mat-label>Welcome message from the parents</mat-label>
            <textarea matInput formControlName="message" rows="3" maxlength="500" placeholder="We can't wait to hear your favourites…"></textarea>
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Opens on (optional)</mat-label>
            <input matInput [matDatepicker]="od" formControlName="opensDate" />
            <mat-datepicker-toggle matIconSuffix [for]="od" />
            <mat-datepicker #od />
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Opening time</mat-label>
            <input matInput [matTimepicker]="ot" formControlName="opensTime" />
            <mat-timepicker-toggle matIconSuffix [for]="ot" />
            <mat-timepicker #ot />
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Closes on (optional)</mat-label>
            <input matInput [matDatepicker]="cd" formControlName="closesDate" />
            <mat-datepicker-toggle matIconSuffix [for]="cd" />
            <mat-datepicker #cd />
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Closing time</mat-label>
            <input matInput [matTimepicker]="ct" formControlName="closesTime" />
            <mat-timepicker-toggle matIconSuffix [for]="ct" />
            <mat-timepicker #ct />
          </mat-form-field>
        </div>
        @if (form().hasError('closeBeforeOpen')) {
          <p class="form-err" role="alert">The closing time must be after the opening time.</p>
        }
        <div class="radio-block">
          <span class="lbl" id="lang-lbl">Language of the poll page</span>
          <mat-radio-group formControlName="language" aria-labelledby="lang-lbl">
            <mat-radio-button [value]="null">Each guest's phone language</mat-radio-button>
            @for (l of languages; track l) {
              <mat-radio-button [value]="l">{{ languageLabels[l] }}</mat-radio-button>
            }
          </mat-radio-group>
          <p class="hint">Guests can switch any time with the language button at the top. Names show in their script too.</p>
        </div>
        <div class="radio-block">
          <span class="lbl" id="access-lbl">Who can vote</span>
          <mat-radio-group formControlName="access" aria-labelledby="access-lbl">
            <mat-radio-button value="open">Anyone with the link</mat-radio-button>
            <mat-radio-button value="guests">Only people on our guest list</mat-radio-button>
          </mat-radio-group>
          @if (form().controls.access.value === 'guests') {
            <p class="hint">
              Anyone can still see the poll and the reveal. Voting, suggesting names and guessing need your OK: add people on the
              Guest list page (from the menu, or Settings on phones), or approve them when they ask to join. Add yourselves too if you want to vote.
              Votes already cast stay.
            </p>
          }
        </div>
        <div class="see-block">
          <mat-slide-toggle formControlName="reactions">Reactions &amp; comments on names</mat-slide-toggle>
          <p class="hint">After voting, people can react to each name (❤️ 😍 👏 🙏 🤔) and leave a short comment. Only people who voted and your family see them; you can hide or delete any comment (Results tab). Votes aren't affected.</p>
        </div>
      } @else {
        <div class="form-grid">
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Minimum picks per voter</mat-label>
            <input matInput type="number" min="1" max="50" formControlName="minSelections" />
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Maximum picks per voter</mat-label>
            <input matInput type="number" min="1" max="50" formControlName="maxSelections" />
          </mat-form-field>
        </div>
        @if (form().hasError('minMax')) {
          <p class="form-err" role="alert">The maximum must be at least the minimum.</p>
        }
        <div class="see-block">
          <mat-slide-toggle formControlName="allowVoteChange">Let voters change their vote while the poll is open</mat-slide-toggle>
        </div>
        <div class="radio-block">
          <span class="lbl" id="order-lbl">Name order on the ballot</span>
          <mat-radio-group formControlName="nameOrder" aria-labelledby="order-lbl">
            @for (o of orders; track o.key) {
              <mat-radio-button [value]="o.key">{{ o.label }}</mat-radio-button>
            }
          </mat-radio-group>
          @if (form().controls.nameOrder.value === 'shuffle') {
            <p class="hint">Names at the top get more votes just for being first. Each voter sees their own order, which stays the same when they come back.</p>
          }
        </div>
        <fieldset class="see-block">
          <legend class="lbl">Show on name cards</legend>
          <mat-slide-toggle formControlName="showMeaning">Meaning</mat-slide-toggle>
          <mat-slide-toggle formControlName="showOrigin">Origin</mat-slide-toggle>
          <mat-slide-toggle formControlName="showGender">Boy / girl / unisex tag</mat-slide-toggle>
        </fieldset>
        <div class="toggle-row">
          <mat-slide-toggle formControlName="allowSuggestions">Allow family to suggest names</mat-slide-toggle>
          @if (form().controls.allowSuggestions.value) {
            <mat-form-field appearance="outline" subscriptSizing="dynamic" class="small-field">
              <mat-label>Max suggestions per person</mat-label>
              <input matInput type="number" min="1" max="20" formControlName="maxSuggestionsPerUser" />
            </mat-form-field>
          }
        </div>
        @if (form().controls.allowSuggestions.value) {
          <div class="see-block sub-toggle">
            <mat-slide-toggle formControlName="requireMeaning">Ask suggesters for the meaning (required)</mat-slide-toggle>
          </div>
        }
        <div class="radio-block">
          <span class="lbl" id="vis-lbl">Who can see results?</span>
          <mat-radio-group formControlName="resultsVisibility" aria-labelledby="vis-lbl">
            @for (v of visibilities; track v.key) {
              <mat-radio-button [value]="v.key">{{ v.label }}</mat-radio-button>
            }
          </mat-radio-group>
        </div>
        <div class="radio-block">
          <span class="lbl" id="mode-lbl">Results detail</span>
          <mat-radio-group formControlName="resultsMode" aria-labelledby="mode-lbl">
            <mat-radio-button value="full">Full leaderboard</mat-radio-button>
            <mat-radio-button value="top3">Top 3 only</mat-radio-button>
          </mat-radio-group>
        </div>
        <fieldset class="see-block">
          <legend class="lbl">What voters see</legend>
          <mat-slide-toggle formControlName="showMessage">Your welcome message</mat-slide-toggle>
          <mat-slide-toggle formControlName="showDob">Baby's date of birth</mat-slide-toggle>
          <mat-slide-toggle formControlName="showRashi">Rashi and nakshatra</mat-slide-toggle>
          <mat-slide-toggle formControlName="showVoterCount">How many people have voted</mat-slide-toggle>
          <mat-slide-toggle formControlName="showWhoVoted">A “who has voted” list (only people who choose to be listed; never their picks)</mat-slide-toggle>
          <p class="hint">Turn off anything you'd rather keep within the family. The names and the starting syllables are always shown.</p>
        </fieldset>
      }
    </div>
  `,
  styles: `
    .form-err {
      color: var(--mat-sys-error);
      margin: 0 0 8px;
      font-size: 0.85rem;
    }
    .toggle-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 16px;
      margin: 12px 0;
    }
    .small-field {
      width: 220px;
    }
    .radio-block {
      display: flex;
      flex-direction: column;
      margin: 12px 0;
    }
    .radio-block mat-radio-group {
      display: flex;
      flex-wrap: wrap;
      gap: 0 12px;
    }
    .lbl {
      font-weight: 600;
      font-size: 0.9rem;
    }
    .see-block {
      border: 0;
      padding: 0;
      margin: 16px 0 4px;
      display: grid;
      gap: 6px;
    }
    .see-block mat-slide-toggle {
      min-height: 40px;
      display: flex;
      align-items: center;
    }
    .sub-toggle {
      margin-top: -4px;
    }
    .hint {
      margin: 2px 0 0;
      font-size: 0.8rem;
      color: var(--nk-ink-soft);
    }
  `,
})
export class PollFormFields {
  readonly form = input.required<PollForm>();
  readonly section = input<'basics' | 'rules'>('basics');
  protected readonly orders = NAME_ORDERS.map((key) => ({ key, label: NAME_ORDER_LABELS[key] }));
  protected readonly languages = POLL_LANGUAGES;
  protected readonly languageLabels = POLL_LANGUAGE_LABELS;
  protected readonly visibilities = (Object.keys(VISIBILITY_LABELS) as ResultsVisibility[]).map((key) => ({
    key,
    label: VISIBILITY_LABELS[key],
  }));
}
