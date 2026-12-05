import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { TPipe } from '../../../core/i18n/t.pipe';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { catchError, distinctUntilChanged, of, switchMap } from 'rxjs';
import { Blessing, BLESSER_NAME_MAX, BLESSING_MAX, BLESSING_MIN } from '../../../core/models/keepsake.model';
import { BlessingsMode } from '../../../core/models/poll.model';
import { Relation, RELATION_LABELS, RELATIONS, relationShort } from '../../../core/models/relation.model';
import { KeepsakeService } from '../../../core/services/keepsake.service';
import { PrefsSync } from '../../../core/services/prefs-sync.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmService } from '../../../shared/components/confirm-dialog/confirm-dialog';
import { PollerContext } from '../poller-context';
import { SignInCard } from './sign-in-card';

const SHOWN = 30;

/** Blessings wall on the reveal page: one short wish per guest; the family shows or hides each. */
@Component({
  selector: 'app-blessings-wall',
  imports: [TPipe, 
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    SignInCard,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="bw" aria-labelledby="bw-h">
      <div class="bw-head">
        <h2 id="bw-h"><mat-icon aria-hidden="true">volunteer_activism</mat-icon> {{ 'Blessings for {name}' | t: { name: babyName() } }}</h2>
        <p class="muted">{{ 'Leave a little wish for the baby. {family} will keep them as a keepsake.' | t: { family: ctx.coupleName() } }}</p>
      </div>

      @if (!ctx.voter()) {
        <app-sign-in-card heading="Sign in to leave a blessing" />
      } @else if (mine() === undefined) {
        <div class="nk-card bw-form muted small">{{ 'Loading…' | t }}</div>
      } @else if (mine() && !editing()) {
        @if (mine(); as b) {
          <div class="nk-card bw-mine">
            <p class="bw-text">“{{ b.text }}”</p>
            <p class="bw-by">— {{ b.name }}@if (b.relation) { <span class="tag tag-relation">{{ short(b.relation) | t }}</span> }</p>
            <p class="small bw-status" [class]="'small bw-status s-' + b.status">
              @switch (b.status) {
                @case ('pending') { <mat-icon aria-hidden="true">hourglass_top</mat-icon> {{ 'Waiting for the family to see it' | t }} }
                @case ('approved') { <mat-icon aria-hidden="true">check_circle</mat-icon> {{ 'On the wall. Thank you!' | t }} }
                @case ('hidden') { <mat-icon aria-hidden="true">visibility_off</mat-icon> {{ 'The family is keeping this one private' | t }} }
              }
            </p>
            <div class="row">
              @if (b.status !== 'hidden') {
                <button mat-button type="button" (click)="edit(b)"><mat-icon>edit</mat-icon> {{ 'Edit' | t }}</button>
              }
              <button mat-button type="button" (click)="remove()"><mat-icon>delete</mat-icon> {{ 'Delete' | t }}</button>
            </div>
          </div>
        }
      } @else {
        <form class="nk-card bw-form" [formGroup]="form" (ngSubmit)="save()">
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="bw-wish">
            <mat-label>{{ 'Your blessing' | t }}</mat-label>
            <textarea matInput formControlName="text" rows="3" [maxlength]="max" [placeholder]="'May you grow up surrounded by love and laughter…' | t"></textarea>
            <mat-hint align="end">{{ form.controls.text.value.length }}/{{ max }}</mat-hint>
          </mat-form-field>
          <div class="bw-who">
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>{{ 'From' | t }}</mat-label>
              <input matInput formControlName="name" [maxlength]="nameMax" autocomplete="name" />
            </mat-form-field>
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>{{ "You are the baby's… (optional)" | t }}</mat-label>
              <mat-select formControlName="relation">
                <mat-option [value]="null">{{ 'Prefer not to say' | t }}</mat-option>
                @for (r of relations; track r) {
                  <mat-option [value]="r">{{ labels[r] | t }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          </div>
          <div class="row bw-actions">
            <span class="muted small grow">
              {{ (mode() === 'review' ? 'The family sees it first, then it appears on the wall.' : 'It appears on the wall straight away.') | t }}
            </span>
            @if (editing()) {
              <button mat-button type="button" (click)="editing.set(false)">{{ 'Cancel' | t }}</button>
            }
            <button mat-flat-button type="submit" [disabled]="form.invalid || busy()">
              @if (busy()) { <mat-spinner diameter="18" /> } @else { <mat-icon>favorite</mat-icon> }
              {{ (editing() ? 'Save' : 'Send blessing') | t }}
            </button>
          </div>
        </form>
      }

      @if (others().length) {
        <ul class="bw-wall">
          @for (b of shown(); track b.uid) {
            <li class="bw-card" animate.enter="enter-up">
              <p class="bw-text">“{{ b.text }}”</p>
              <p class="bw-by">— {{ b.name }}@if (b.relation) { <span class="tag tag-relation">{{ short(b.relation) | t }}</span> }</p>
            </li>
          }
        </ul>
        @if (others().length > shown().length) {
          <div class="row center"><button mat-button type="button" (click)="limit.set(limit() + SHOWN)">{{ 'Show more blessings' | t }}</button></div>
        }
      } @else if (wall() !== null && !mine()) {
        <p class="muted small center-text">{{ 'Be the first to bless {name} 💛' | t: { name: babyName() } }}</p>
      }
    </section>
  `,
  styles: `
    .bw {
      display: flex;
      flex-direction: column;
      gap: 14px;
      width: min(100% - 32px, 920px);
      margin: 24px auto 8px;
    }
    .bw-head h2 {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0 0 4px;
    }
    .bw-head h2 mat-icon {
      color: var(--nk-rose-deep);
    }
    .bw-head p {
      margin: 0;
    }
    .bw-form,
    .bw-mine {
      display: grid;
      gap: 12px;
    }
    .bw-who {
      display: grid;
      gap: 12px;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    }
    .bw-actions {
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }
    .grow {
      flex: 1 1 220px;
    }
    .bw-status {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 0;
    }
    .bw-status mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
    }
    .s-approved mat-icon {
      color: var(--nk-sage-deep, #3e7d64);
    }
    .bw-wall {
      list-style: none;
      margin: 0;
      padding: 0;
      columns: 3 260px;
      column-gap: 14px;
    }
    .bw-card {
      break-inside: avoid;
      margin: 0 0 14px;
      padding: 16px 18px;
      border-radius: var(--nk-radius);
      background: var(--nk-surface);
      border: 1px solid var(--nk-line);
      box-shadow: var(--nk-shadow);
    }
    .bw-text {
      margin: 0 0 8px;
      font-family: var(--nk-font-display, Fraunces, Georgia, serif);
      font-style: italic;
      font-size: 1.05rem;
      line-height: 1.5;
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
    .bw-by {
      margin: 0;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      font-weight: 600;
    }
    .center {
      justify-content: center;
    }
    .center-text {
      text-align: center;
    }
  `,
})
export class BlessingsWall {
  readonly babyName = input.required<string>();
  readonly mode = input.required<BlessingsMode>();

  protected readonly ctx = inject(PollerContext);
  private readonly keepsake = inject(KeepsakeService);
  private readonly prefs = inject(PrefsSync);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly SHOWN = SHOWN;
  protected readonly max = BLESSING_MAX;
  protected readonly nameMax = BLESSER_NAME_MAX;
  protected readonly relations = RELATIONS;
  protected readonly labels = RELATION_LABELS;
  protected readonly short = relationShort;
  protected readonly busy = signal(false);
  protected readonly editing = signal(false);
  protected readonly limit = signal(SHOWN);

  protected readonly form = new FormGroup({
    text: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(BLESSING_MIN), Validators.maxLength(BLESSING_MAX), Validators.pattern(/\S\s*\S/)],
    }),
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(BLESSER_NAME_MAX), Validators.pattern(/\S/)] }),
    relation: new FormControl<Relation | null>(null),
  });

  protected readonly wall = toSignal<Blessing[] | null>(
    toObservable(computed(() => this.ctx.pollId())).pipe(
      distinctUntilChanged(),
      switchMap((id) => (id ? this.keepsake.approvedBlessings$(id).pipe(catchError(() => of([] as Blessing[]))) : of(null))),
    ),
    { initialValue: null },
  );
  /** The wall without the guest's own wish (it has its own card above). */
  protected readonly others = computed(() => {
    const me = this.ctx.voter()?.uid;
    return (this.wall() ?? []).filter((b) => b.uid !== me);
  });
  protected readonly shown = computed(() => this.others().slice(0, this.limit()));

  private readonly key = computed(() => {
    const id = this.ctx.pollId();
    const u = this.ctx.voter();
    return id && u ? `${id}|${u.uid}` : null;
  });
  protected readonly mine = toSignal<Blessing | null | undefined>(
    toObservable(this.key).pipe(
      distinctUntilChanged(),
      switchMap((k) => {
        if (!k) return of(null);
        const [pollId, uid] = k.split('|');
        return this.keepsake.myBlessing$(pollId, uid).pipe(catchError(() => of(null)));
      }),
    ),
    { initialValue: undefined },
  );

  constructor() {
    // Prefill "From" with how the family already knows this person.
    effect(() => {
      const u = this.ctx.voter();
      const vote = this.ctx.myVote();
      const id = this.prefs.identity();
      untracked(() => {
        if (!u || this.form.controls.name.dirty) return;
        this.form.patchValue({
          name: (vote?.displayName || id?.displayName || u.displayName || '').slice(0, BLESSER_NAME_MAX),
          relation: vote?.relation ?? id?.relation ?? null,
        });
      });
    });
  }

  protected edit(b: Blessing): void {
    this.form.reset({ text: b.text, name: b.name, relation: b.relation ?? null });
    this.editing.set(true);
  }

  protected async save(): Promise<void> {
    const id = this.ctx.pollId();
    const u = this.ctx.voter();
    if (!id || !u || this.form.invalid) return;
    const v = this.form.getRawValue();
    this.busy.set(true);
    try {
      await this.keepsake.saveBlessing(id, u.uid, { text: v.text, name: v.name, relation: v.relation }, this.mode(), !!this.mine());
      this.editing.set(false);
      this.toast.success(this.mode() === 'review' ? 'Thank you! Your blessing is on its way to the family 💛' : 'Thank you! Your blessing is on the wall 💛');
    } catch (err) {
      this.toast.error(err, 'Your blessing couldn’t be saved. Please try again.');
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(): Promise<void> {
    const id = this.ctx.pollId();
    const u = this.ctx.voter();
    if (!id || !u) return;
    const ok = await this.confirm.confirm({ title: 'Delete your blessing?', message: 'It will be removed from the wall.', confirmText: 'Delete', danger: true });
    if (!ok) return;
    try {
      await this.keepsake.removeBlessing(id, u.uid);
      this.form.controls.text.reset('');
      this.toast.info('Blessing deleted');
    } catch (err) {
      this.toast.error(err);
    }
  }
}
