import { Clipboard } from '@angular/cdk/clipboard';
import { I18n } from '../../../core/i18n/i18n.service';
import { NativePipe } from '../../../core/i18n/native.pipe';
import { NameGender, OwnSpelling } from '../../../core/i18n/native-script';
import { TPipe } from '../../../core/i18n/t.pipe';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Guess } from '../../../core/models/keepsake.model';
import { DEFAULT_REVEAL_STYLE, Reveal, RevealStyle } from '../../../core/models/poll.model';
import { nameKey } from '../../../core/utils/name-utils';
import { ToastService } from '../../../core/services/toast.service';
import { formatDate } from '../../../core/utils/date-utils';
import { celebrate, prefersReducedMotion } from '../../../core/utils/motion';
import { downloadRevealCard, RevealCardFormat } from '../../../core/utils/reveal-card';
import { ordinal } from '../../../core/utils/tally';
import { ScratchCard } from './scratch-card';

type Phase = 'scratch' | 'sealed' | 'opening' | 'name' | 'done';

const PETALS = Array.from({ length: 16 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: (i % 8) * 0.45,
  duration: 6 + (i % 5),
  hue: i % 3,
}));

/**
 * The reveal moment: sealed envelope (or a scratch card) → opens → name letter by letter with a gold shimmer →
 * confetti + falling petals → details. Used by the public page and by the admin preview.
 */
@Component({
  selector: 'app-reveal-experience',
  imports: [TPipe, NativePipe, ScratchCard, MatButtonModule, MatIconModule, MatMenuModule, MatTooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reveal-experience.html',
})
export class RevealExperience {
  protected readonly i18n = inject(I18n);
  private readonly toast = inject(ToastService);
  private readonly clipboard = inject(Clipboard);

  readonly reveal = input.required<Reveal>();
  readonly coupleDisplayName = input.required<string>();
  readonly shareUrl = input('');
  readonly pickedByMe = input(false);
  /** The family can hide rashi / nakshatra from voters. */
  readonly showRashi = input(true);
  /** Preview mode (admin dialog): no share actions. */
  readonly preview = input(false);
  /** The family's choice of animation, celebration and extras. */
  readonly revealStyle = input<RevealStyle>(DEFAULT_REVEAL_STYLE);
  /** The viewer's own "Guess the name" pick, if they made one. */
  readonly myGuess = input<Guess | null>(null);
  /** For the name in the guest's script (Hindi / Gujarati): the baby's sex and the parents' own spelling. */
  readonly nameGender = input<NameGender>('unisex');
  readonly ownSpelling = input<OwnSpelling | null>(null);
  /** The name and details are on screen (after the animation). */
  readonly finished = output<void>();

  /** Guess results: shown when the family ran the game and someone guessed. */
  protected readonly guesses = computed(() => {
    const g = this.reveal().guesses;
    return this.revealStyle().guessing && g && g.total > 0 ? g : null;
  });
  protected readonly guessedRight = computed(() => {
    const g = this.myGuess();
    return !!g && nameKey(g.name) === nameKey(this.reveal().finalName);
  });
  protected readonly moreGuessers = computed(() => {
    const g = this.guesses();
    return g ? Math.max(0, g.correct - g.names.length) : 0;
  });
  protected readonly showPetals = computed(() => ['confetti', 'petals', 'diyas'].includes(this.revealStyle().celebration));

  protected readonly phase = signal<Phase>('sealed');
  protected readonly petals = PETALS;
  protected readonly canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  protected readonly letters = computed(() => Array.from(this.reveal().finalName));
  protected readonly ordinal = ordinal;
  protected readonly dateLabel = computed(() =>
    formatDate(this.reveal().revealAt ?? new Date(), { day: 'numeric', month: 'long', year: 'numeric' }),
  );
  protected readonly whatsappHref = computed(
    () =>
      `https://wa.me/?text=${encodeURIComponent(`${this.i18n.t('🎉 Our little one has a name! Find out here…')} ${this.shareUrl()}`)}`,
  );

  private timers: ReturnType<typeof setTimeout>[] = [];

  constructor() {
    inject(DestroyRef).onDestroy(() => this.clearTimers());
    // (Re)start whenever the revealed name changes.
    effect(() => {
      this.reveal().finalName;
      untracked(() => this.start());
    });
  }

  protected start(): void {
    this.clearTimers();
    if (prefersReducedMotion()) {
      this.phase.set('done');
      this.finished.emit();
      return;
    }
    if (this.revealStyle().style === 'simple') {
      // No envelope: the name appears straight away, letter by letter.
      this.showName();
      return;
    }
    if (this.revealStyle().style === 'scratch') {
      // No auto-play: the guest scratches (or taps "Reveal without scratching").
      this.phase.set('scratch');
      return;
    }
    this.phase.set('sealed');
    this.later(() => this.open(), 3000); // auto-play after 3s
  }

  protected open(): void {
    if (this.phase() !== 'sealed') return;
    this.clearTimers();
    this.phase.set('opening');
    this.later(() => this.showName(), 1100);
  }

  protected showName(): void {
    this.phase.set('name');
    const lettersMs = this.letters().length * 110 + 500;
    this.later(() => {
      this.phase.set('done');
      this.finished.emit();
      if (this.revealStyle().celebration === 'confetti') void celebrate('reveal');
    }, lettersMs);
  }

  protected replay(): void {
    this.start();
  }

  protected async copy(): Promise<void> {
    let ok = false;
    try {
      await navigator.clipboard.writeText(this.shareUrl());
      ok = true;
    } catch {
      ok = this.clipboard.copy(this.shareUrl());
    }
    if (ok) this.toast.success('Link copied to clipboard');
  }

  protected async share(): Promise<void> {
    try {
      await navigator.share({ title: this.i18n.t('🎉 Meet our little one!'), text: this.i18n.t('Our little one has a name!'), url: this.shareUrl() });
    } catch {
      /* cancelled */
    }
  }

  protected async downloadCard(format: RevealCardFormat): Promise<void> {
    const r = this.reveal();
    try {
      await downloadRevealCard({
        name: r.finalName,
        meaning: r.meaning,
        coupleDisplayName: this.coupleDisplayName(),
        dateLabel: this.dateLabel(),
        format,
        stats:
          this.revealStyle().showStats && r.onBallot && r.voteCount > 0
            ? { votes: r.voteCount, rank: r.rank, voters: r.totalVoters }
            : null,
      });
    } catch (err) {
      this.toast.error(err, 'Couldn’t create the card on this device.');
    }
  }

  private later(fn: () => void, ms: number): void {
    this.timers.push(setTimeout(fn, ms));
  }

  private clearTimers(): void {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }
}
