import { ChangeDetectionStrategy, Component, computed, effect, inject, Injector, input, signal, untracked } from '@angular/core';
import { AnalyticsService } from '../../../core/services/analytics.service';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatAutocompleteModule, MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatRadioModule } from '@angular/material/radio';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { RouterLink } from '@angular/router';
import { MatTimepickerModule } from '@angular/material/timepicker';
import { catchError, of, switchMap } from 'rxjs';
import { BLESSINGS_MODE_LABELS, BLESSINGS_MODES, BlessingsMode, DEFAULT_REVEAL_STYLE, Poll, PollName, Reveal, RevealInput, RevealStyle, Vote } from '../../../core/models/poll.model';
import { Guess } from '../../../core/models/keepsake.model';
import { KeepsakeService } from '../../../core/services/keepsake.service';
import { PollsService } from '../../../core/services/polls.service';
import { RevealDetails, RevealService, statsDiffer } from '../../../core/services/reveal.service';
import { ToastService } from '../../../core/services/toast.service';
import { combineDateTime, formatDateTime } from '../../../core/utils/date-utils';
import { nameKey } from '../../../core/utils/name-utils';
import { computeTally, medal } from '../../../core/utils/tally';
import { ConfirmService } from '../../../shared/components/confirm-dialog/confirm-dialog';
import { QrShare } from '../../../shared/components/qr-share/qr-share';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';
import { openAdminDialog } from '../admin-store';
import { RevealPreviewData, RevealPreviewDialog } from './reveal-preview-dialog';
import { createRevealStyleForm, readRevealStyleForm, RevealStyleFields } from './reveal-style-fields';

type Stats = Omit<RevealInput, keyof RevealDetails>;

@Component({
  selector: 'app-reveal-admin',
  imports: [
    ReactiveFormsModule,
    MatAutocompleteModule,
    MatButtonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatRadioModule,
    MatSlideToggleModule,
    MatTimepickerModule,
    RouterLink,
    QrShare,
    Skeleton,
    RevealStyleFields,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reveal-admin.html',
  styleUrl: './reveal-admin.scss',
})
export class RevealAdmin {
  readonly poll = input.required<Poll>();
  readonly names = input.required<readonly PollName[]>();
  readonly votes = input.required<readonly Vote[]>();
  readonly readonly = input(false);

  private readonly revealSvc = inject(RevealService);
  private readonly pollsSvc = inject(PollsService);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly analytics = inject(AnalyticsService);
  private readonly keepsake = inject(KeepsakeService);

  protected readonly medal = medal;
  protected readonly blessingModes = BLESSINGS_MODES.map((key) => ({ key, label: BLESSINGS_MODE_LABELS[key] }));
  protected readonly savingGames = signal(false);

  /** Live guesses (family only), for the "Guess the name" card. */
  protected readonly guesses = toSignal<Guess[] | null>(
    toObservable(computed(() => (this.poll().revealStyle.guessing ? this.poll().id : null))).pipe(
      switchMap((id) => (id ? this.keepsake.guesses$(id).pipe(catchError(() => of(null))) : of(null))),
    ),
    { initialValue: null },
  );
  /** Most-guessed names so far: [name, count]. */
  protected readonly topGuesses = computed(() => {
    const counts = new Map<string, number>();
    for (const g of this.guesses() ?? []) counts.set(g.name, (counts.get(g.name) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  });
  protected readonly fmt = formatDateTime;
  protected readonly busy = signal(false);
  protected readonly editing = signal(false);

  protected readonly reveal = toSignal<Reveal | null | undefined>(
    toObservable(computed(() => this.poll().id)).pipe(
      switchMap((id) => this.revealSvc.reveal$(id).pipe(catchError(() => of(null)))),
    ),
    { initialValue: undefined },
  );

  protected readonly form = new FormGroup({
    finalName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(40)] }),
    meaning: new FormControl('', { nonNullable: true }),
    origin: new FormControl('', { nonNullable: true }),
    revealMessage: new FormControl('', { nonNullable: true, validators: Validators.maxLength(600) }),
    babyPhotoUrl: new FormControl('', { nonNullable: true, validators: Validators.pattern(/^(https?:\/\/\S+)?$/) }),
    when: new FormControl<'now' | 'schedule'>('now', { nonNullable: true }),
    date: new FormControl<Date | null>(null),
    time: new FormControl<Date | null>(null),
  });

  /** How the reveal looks (saved on the poll; seeded from the family default when the poll was created). */
  protected readonly styleForm = createRevealStyleForm(DEFAULT_REVEAL_STYLE);
  private styleFor = '';
  /** Last live tally the reveal numbers were synced for (one refresh per change). */
  private syncedKey = '';

  private readonly nameQuery = toSignal(this.form.controls.finalName.valueChanges, { initialValue: '' });
  protected readonly when = toSignal(this.form.controls.when.valueChanges, { initialValue: this.form.controls.when.value });

  protected readonly tally = computed(() => computeTally(this.names(), this.votes(), true));
  protected readonly options = computed(() => {
    const q = this.nameQuery().trim().toLowerCase();
    return this.tally().rows.filter((r) => !q || r.name.nameLower.includes(q));
  });
  protected readonly topPick = computed(() => this.tally().rows[0] ?? null);

  constructor() {
    // Load the poll's reveal look once per poll (and again while it hasn't been edited).
    effect(() => {
      const p = this.poll();
      untracked(() => {
        if (this.styleFor === p.id && this.styleForm.dirty) return;
        this.styleFor = p.id;
        this.styleForm.reset(createRevealStyleForm(p.revealStyle).getRawValue());
      });
    });
    // Keep the reveal's vote numbers in step with the latest votes (e.g. a vote was removed or the
    // poll was reopened after the reveal). The page's live votes spot a change; the refresh itself
    // re-reads everything from the server and only writes when the stored numbers are out of date.
    effect(() => {
      const r = this.reveal();
      if (!r || this.readonly()) return;
      const p = this.poll();
      const live = this.currentStats(r.finalName);
      if (!statsDiffer(r, live, p.revealStyle.runnersUp)) return;
      const key = JSON.stringify([p.id, r.finalName, live.voteCount, live.totalVoters, live.rank, live.runnersUp]);
      if (key === this.syncedKey) return;
      this.syncedKey = key;
      untracked(() => {
        this.revealSvc.refreshStats(p).catch((err: unknown) => console.warn('Reveal numbers not refreshed', err));
      });
    });
    // When a reveal exists, load its editable details into the form.
    effect(() => {
      const r = this.reveal();
      if (!r) return;
      untracked(() =>
        this.form.patchValue({
          finalName: r.finalName,
          meaning: r.meaning ?? '',
          origin: r.origin ?? '',
          revealMessage: r.revealMessage ?? '',
          babyPhotoUrl: r.babyPhotoUrl ?? '',
        }),
      );
    });
  }

  protected pick(e: MatAutocompleteSelectedEvent): void {
    const row = this.tally().rows.find((r) => r.name.name === e.option.value);
    if (row) {
      this.form.patchValue({ meaning: row.name.meaning ?? '', origin: row.name.origin ?? '' });
    }
  }

  private details(): RevealDetails {
    const v = this.form.getRawValue();
    return {
      finalName: v.finalName.trim(),
      meaning: v.meaning,
      origin: v.origin,
      revealMessage: v.revealMessage,
      babyPhotoUrl: v.babyPhotoUrl,
    };
  }

  private currentStats(name: string): Stats {
    return this.revealSvc.statsFromData(this.names(), this.votes(), name, this.poll().syllables);
  }

  private revealAt(): Date | null {
    const v = this.form.getRawValue();
    if (v.when !== 'schedule') return null;
    return combineDateTime(v.date, v.time);
  }

  protected preview(): void {
    const d = this.details();
    if (!d.finalName) {
      this.toast.info('Enter the final name to preview the reveal.');
      return;
    }
    const stats = this.currentStats(d.finalName);
    const style = readRevealStyleForm(this.styleForm);
    const reveal: Reveal = {
      ...d,
      ...stats,
      runnersUp: style.runnersUp ? stats.runnersUp : undefined,
      nakshatraLabel: this.poll().nakshatraLabel,
      revealAt: this.reveal()?.revealAt ?? this.revealAt() ?? new Date(),
      revealedBy: '',
      createdAt: null,
      updatedAt: null,
    };
    openAdminDialog<RevealPreviewDialog, RevealPreviewData, void>(this.dialog, this.injector, RevealPreviewDialog, {
      data: { reveal, coupleDisplayName: this.poll().coupleDisplayName, style, showRashi: this.poll().display.showRashi },
      width: '960px',
      maxWidth: '98vw',
      autoFocus: false,
      panelClass: 'dialog-wide',
    });
  }

  protected async save(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.styleForm.invalid || this.busy()) return;
    const poll = this.poll();
    const d = this.details();
    let at = this.revealAt();
    if (this.form.controls.when.value === 'schedule') {
      if (!at) {
        this.toast.error('Choose a date and time for the scheduled reveal.');
        return;
      }
      if (at.getTime() <= Date.now()) at = null; // in the past → reveal now
    }

    let closePolls = false;
    if (poll.status === 'open') {
      closePolls = await this.confirm.confirm({
        title: 'Close the poll too?',
        message: 'The poll is still open. Revealing the name usually means voting is over — close it now?',
        confirmText: 'Close poll & continue',
        cancelText: 'Keep it open',
        icon: 'lock',
      });
    }

    this.busy.set(true);
    try {
      const others = (await this.pollsSvc.pollsForBaby(poll.coupleId, poll.babyId)).filter((p) => p.id !== poll.id);
      let targets: Poll[] = [poll];
      if (others.length) {
        const applyAll = await this.confirm.confirm({
          title: 'Apply to other polls?',
          message: `Apply this reveal to the other ${others.length} ${others.length === 1 ? 'poll' : 'polls'} for this baby too?`,
          confirmText: 'Yes, apply to all',
          cancelText: 'Only this poll',
          icon: 'library_add',
        });
        if (applyAll) targets = [poll, ...others];
      }
      // Latest votes from the server, not what this page last rendered.
      const statsByPoll = new Map<string, Stats>();
      for (const p of targets) statsByPoll.set(p.id, await this.revealSvc.statsFor(p, d.finalName));
      await this.revealSvc.saveReveal({
        polls: targets,
        details: d,
        statsByPoll,
        revealAt: at,
        closePolls,
        style: readRevealStyleForm(this.styleForm),
      });
      this.styleForm.markAsPristine();
      this.analytics.event('name_revealed');
      this.toast.success(at ? `Reveal scheduled for ${formatDateTime(at)} ✨` : 'The name is revealed! 🎉');
    } catch (err) {
      this.toast.error(err);
    } finally {
      this.busy.set(false);
    }
  }

  protected async saveDetails(): Promise<void> {
    if (this.form.invalid || this.styleForm.invalid) return;
    this.busy.set(true);
    try {
      const name = this.reveal()?.finalName ?? this.details().finalName;
      await this.revealSvc.updateDetails(this.poll(), name, this.details(), readRevealStyleForm(this.styleForm));
      this.styleForm.markAsPristine();
      this.editing.set(false);
      this.toast.success('Reveal updated');
    } catch (err) {
      this.toast.error(err);
    } finally {
      this.busy.set(false);
    }
  }

  protected async undo(): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Undo the reveal?',
      message: 'The reveal page goes back to “not revealed yet” and the baby is marked as still naming. Guests who already saw it will remember, of course!',
      confirmText: 'Undo reveal',
      danger: true,
    });
    if (!ok) return;
    this.busy.set(true);
    try {
      const r = this.reveal();
      await this.revealSvc.undo(this.poll(), true);
      this.form.reset({ when: 'now' });
      this.toast.success(r ? `Reveal of “${r.finalName}” undone` : 'Reveal undone');
    } catch (err) {
      this.toast.error(err);
    } finally {
      this.busy.set(false);
    }
  }

  /** Saves the guessing game / blessings wall straight away (they matter while voting is open). */
  protected async setGames(change: Partial<Pick<RevealStyle, 'guessing' | 'blessings'>>): Promise<void> {
    const p = this.poll();
    const next: RevealStyle = { ...p.revealStyle, ...change };
    this.savingGames.set(true);
    try {
      await this.revealSvc.updateStyle(p.id, next);
      // Keep the look form in step, so a later reveal save doesn't undo this.
      this.styleForm.patchValue(change, { emitEvent: false });
      // The guess tally is part of the reveal: refresh it when the game changes after a reveal.
      if (this.reveal() && 'guessing' in change) await this.revealSvc.refreshStats({ ...p, revealStyle: next });
      this.toast.success(
        'guessing' in change
          ? change.guessing ? 'Guess the name is on' : 'Guess the name is off'
          : change.blessings === 'off' ? 'Blessings wall is off' : 'Blessings wall is on',
      );
    } catch (err) {
      this.toast.error(err);
    } finally {
      this.savingGames.set(false);
    }
  }

  protected setBlessings(mode: BlessingsMode): void {
    void this.setGames({ blessings: mode });
  }

  protected revealUrl(): string {
    return `${location.origin}/p/${this.poll().id}/reveal`;
  }

  protected isTop(name: string): boolean {
    return this.topPick()?.name.nameLower === nameKey(name);
  }
}
