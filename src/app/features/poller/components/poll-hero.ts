import { ChangeDetectionStrategy, Component, computed, input, inject } from '@angular/core';
import { I18n } from '../../../core/i18n/i18n.service';
import { TPipe } from '../../../core/i18n/t.pipe';
import { MatIconModule } from '@angular/material/icon';
import { SEX_ICONS, SEX_LABELS } from '../../../core/models/baby.model';
import { Poll } from '../../../core/models/poll.model';
import { formatDate } from '../../../core/utils/date-utils';
import { Countdown } from '../../../shared/components/countdown/countdown';
import { SyllableChips } from '../../../shared/components/syllable-chips/syllable-chips';

/** Public hero: couple, welcome note, baby info card and starting syllables. */
@Component({
  selector: 'app-poll-hero',
  imports: [TPipe, MatIconModule, SyllableChips, Countdown],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="poll-hero hero-bg">
      <div class="poll-hero-inner" animate.enter="enter-up">
        @if (cover(); as src) {
          <img class="hero-cover" [class.compact]="compact()" [src]="src" [alt]="'A photo from the family' | t" />
        }
        <div class="eyebrow">{{ poll().title }}</div>
        <h1>
          {{ poll().coupleDisplayName }}
          <span class="muted-h">{{ compact() ? '' : ('are expecting your help!' | t) }}</span>
        </h1>
        @if (poll().message && poll().display.showMessage && !compact()) {
          <blockquote class="welcome">“{{ poll().message }}”</blockquote>
        }

        <div class="baby-card">
          <span class="baby-icon" [class]="'baby-icon sex-' + poll().babySex">
            <mat-icon class="icon-filled">{{ sexIcon() }}</mat-icon>
          </span>
          <div class="baby-meta">
            @if (poll().babyNickname; as nick) {
              <strong class="nickname name-display">“{{ nick }}”</strong>
              <span>{{ sexLabel() | t }}@if (poll().babyDob && poll().display.showDob) { · {{ 'born {date}' | t: { date: dob() } }} }</span>
            } @else {
              <strong>{{ sexLabel() | t }}</strong>
              @if (poll().babyDob && poll().display.showDob) {
                <span>{{ 'Born {date}' | t: { date: dob() } }}</span>
              }
            }
            @if (poll().rashiLabel && poll().display.showRashi) {
              <span class="muted">{{ poll().rashiLabel }} · {{ poll().nakshatraLabel }}</span>
            }
          </div>
        </div>

        @if (poll().syllables.length && !compact()) {
          <div class="syllables">
            <p class="syl-lead">{{ 'Names starting with' | t }}</p>
            <app-syllable-chips [syllables]="poll().syllables" />
          </div>
        }

        @if (showCloseCountdown() && poll().closesAt; as closes) {
          <div class="closes">
            <span class="muted small">{{ 'Voting closes in' | t }}</span>
            <app-countdown [target]="closes" />
          </div>
        }
      </div>
    </section>
  `,
})
export class PollHero {
  protected readonly i18n = inject(I18n);
  readonly poll = input.required<Poll>();
  readonly compact = input(false);
  readonly showCloseCountdown = input(false);
  /** The family's cover photo (data: URL), if they added one. */
  readonly cover = input<string | null>(null);

  protected readonly sexIcon = computed(() => SEX_ICONS[this.poll().babySex]);
  protected readonly sexLabel = computed(() => {
    const s = this.poll().babySex;
    return s === 'unspecified' ? 'Our little one' : `Baby ${SEX_LABELS[s].toLowerCase()}`;
  });
  protected readonly dob = computed(() => formatDate(this.poll().babyDob, { day: 'numeric', month: 'long', year: 'numeric' }, this.i18n.locale()));
}
