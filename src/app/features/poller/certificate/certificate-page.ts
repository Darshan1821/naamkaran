import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked, ViewEncapsulation } from '@angular/core';
import { I18n } from '../../../core/i18n/i18n.service';
import { NativePipe } from '../../../core/i18n/native.pipe';
import { TPipe } from '../../../core/i18n/t.pipe';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { RouterLink } from '@angular/router';
import { catchError, distinctUntilChanged, of, switchMap } from 'rxjs';
import { Blessing, MAX_FEATURED } from '../../../core/models/keepsake.model';
import { Reveal } from '../../../core/models/poll.model';
import { relationShort } from '../../../core/models/relation.model';
import { KeepsakeService } from '../../../core/services/keepsake.service';
import { MetaService } from '../../../core/services/meta.service';
import { RevealService } from '../../../core/services/reveal.service';
import { formatDate } from '../../../core/utils/date-utils';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';
import { NotFound } from '../../not-found/not-found';
import { PollerContext } from '../poller-context';

/** Wishes on the certificate itself when the family pinned none. */
const DEFAULT_EXCERPTS = 3;

/**
 * Printable naming certificate (A4): the name, meaning, birth details, naming date and the
 * family's favourite blessings, with every approved blessing on the pages after it.
 * "Save as PDF" is the browser's print dialog, so Hindi/Gujarati text and fonts come out right.
 */
@Component({
  selector: 'app-certificate-page',
  imports: [TPipe, NativePipe, RouterLink, MatButtonModule, MatIconModule, MatSlideToggleModule, Skeleton, NotFound],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `
    @if (ctx.poll() === null) {
      <app-not-found [title]="'This link doesn\\'t look right' | t" [message]="'Please check the link the parents shared with you.' | t" />
    } @else if (reveal() === undefined) {
      <div class="poller-page"><app-skeleton variant="block" [count]="1" [height]="520" /></div>
    } @else if (reveal() === null) {
      <main class="reveal-wait hero-bg hero-bg-center">
        <div class="rw-inner">
          <h1>{{ 'The certificate is ready after the name reveal' | t }}</h1>
          <p class="muted">{{ 'Come back once {family} have shared the name.' | t: { family: ctx.coupleName() } }}</p>
          <a mat-flat-button [routerLink]="['/p', pollId(), 'reveal']"><mat-icon>celebration</mat-icon> {{ 'Go to the reveal' | t }}</a>
        </div>
      </main>
    } @else if (reveal(); as r) {
      <div class="cert-tools no-print">
        <a mat-button [routerLink]="['/p', pollId(), 'reveal']"><mat-icon>arrow_back</mat-icon> {{ 'Back to the reveal' | t }}</a>
        <span class="cert-spacer"></span>
        @if (extraBlessings().length) {
          <mat-slide-toggle [checked]="includeAll()" (change)="includeAll.set($event.checked)">
            {{ 'Add all {n} blessings' | t: { n: blessings().length } }}
          </mat-slide-toggle>
        }
        <button mat-flat-button type="button" (click)="print()"><mat-icon>picture_as_pdf</mat-icon> {{ 'Save as PDF / Print' | t }}</button>
      </div>
      <p class="cert-hint muted small no-print">{{ 'In the print window, choose' | t }} <strong>{{ 'Save as PDF' | t }}</strong> {{ 'as the printer. A4, portrait.' | t }}</p>

      <div class="cert-pages">
        <article class="cert-sheet" [attr.aria-label]="'Naming certificate' | t">
          <svg class="cert-corner tl" viewBox="0 0 100 100" aria-hidden="true"><use href="#cert-orn" /></svg>
          <svg class="cert-corner tr" viewBox="0 0 100 100" aria-hidden="true"><use href="#cert-orn" /></svg>
          <svg class="cert-corner bl" viewBox="0 0 100 100" aria-hidden="true"><use href="#cert-orn" /></svg>
          <svg class="cert-corner br" viewBox="0 0 100 100" aria-hidden="true"><use href="#cert-orn" /></svg>
          <div class="cert-inner">
            <p class="cert-om">✦ Naamkaran ✦</p>
            <h1 class="cert-title">{{ 'Certificate of Naming' | t }}</h1>
            <p class="cert-lead">{{ 'With joy and blessings, our little one is named' | t }}</p>
            <p class="cert-name">{{ r.finalName }}</p>
            @if (r.finalName | native: ctx.babyNameGender() : ctx.spellingOf(r.finalName); as nat) {
              <p class="cert-native">{{ nat }}</p>
            }
            @if (r.meaning) {
              <p class="cert-meaning">“{{ r.meaning }}”</p>
            }

            <dl class="cert-facts">
              @if (born()) {
                <div><dt>{{ 'Born' | t }}</dt><dd>{{ born() }}</dd></div>
              }
              @if (showRashi() && ctx.poll()?.rashiLabel) {
                <div><dt>{{ 'Rashi · Nakshatra' | t }}</dt><dd>{{ ctx.poll()?.rashiLabel }} · {{ ctx.poll()?.nakshatraLabel }}</dd></div>
              }
              @if (r.matchedSyllable) {
                <div><dt>{{ 'Begins with' | t }}</dt><dd>{{ r.matchedSyllable }}</dd></div>
              }
              <div><dt>{{ 'Named on' | t }}</dt><dd>{{ namedOn() }}</dd></div>
            </dl>

            @if (r.totalVoters > 0 && (ctx.poll()?.display?.showVoterCount ?? true)) {
              <p class="cert-love">{{ (r.totalVoters === 1 ? 'Chosen with love, with the help of {n} family member & friends' : 'Chosen with love, with the help of {n} family members & friends') | t: { n: r.totalVoters } }}</p>
            }

            @if (excerpts().length) {
              <ul class="cert-blessings">
                @for (b of excerpts(); track b.uid) {
                  <li>
                    <span class="cert-b-text">“{{ b.text }}”</span>
                    <span class="cert-b-by">— {{ by(b) }}</span>
                  </li>
                }
              </ul>
            }

            <div class="cert-sign">
              @for (p of parents(); track $index) {
                <div class="cert-sig"><span class="cert-line"></span><span>{{ p }}</span></div>
              }
            </div>
          </div>
        </article>

        @if (includeAll() && extraBlessings().length) {
          <article class="cert-sheet cert-sheet-list" [attr.aria-label]="'All blessings' | t">
            <div class="cert-inner cert-list-inner">
              <p class="cert-om">✦ {{ 'Blessings for {name}' | t: { name: r.finalName } }} ✦</p>
              <ul class="cert-all">
                @for (b of blessings(); track b.uid) {
                  <li>
                    <span class="cert-b-text">“{{ b.text }}”</span>
                    <span class="cert-b-by">— {{ by(b) }}</span>
                  </li>
                }
              </ul>
            </div>
          </article>
        }
      </div>

      <svg width="0" height="0" style="position: absolute" aria-hidden="true">
        <defs>
          <g id="cert-orn" fill="none" stroke="currentColor" stroke-width="1.6">
            <path d="M4 60 Q4 4 60 4" />
            <path d="M12 60 Q12 12 60 12" />
            <circle cx="22" cy="22" r="7" />
            <circle cx="22" cy="22" r="2.5" fill="currentColor" />
            <path d="M22 4 C 30 10, 30 16, 22 15 C 14 16, 14 10, 22 4 Z" />
            <path d="M4 22 C 10 30, 16 30, 15 22 C 16 14, 10 14, 4 22 Z" />
            <path d="M34 34 C 44 30, 52 38, 46 46 C 38 52, 30 44, 34 34 Z" />
          </g>
        </defs>
      </svg>
    }
  `,
  styles: `
    .cert-tools {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 16px;
      width: min(100% - 32px, 210mm);
      margin: 16px auto 4px;
    }
    .cert-spacer {
      flex: 1;
    }
    .cert-hint {
      width: min(100% - 32px, 210mm);
      margin: 0 auto 12px;
    }
    .cert-pages {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 24px;
      padding: 0 16px 32px;
    }
    /* A sheet of A4 paper. Sizes are in container units, so it scales on phones and prints at 210mm. */
    .cert-sheet {
      container-type: inline-size;
      position: relative;
      box-sizing: border-box;
      width: min(100%, 210mm);
      aspect-ratio: 210 / 297;
      background: radial-gradient(circle at 50% 38%, #fffdf7 0%, #fff7e8 60%, #fbefdc 100%);
      color: #3b2a3f;
      box-shadow: 0 10px 40px rgba(59, 42, 63, 0.18);
      overflow: hidden;
      font-family: var(--nk-font-body, system-ui, sans-serif);
    }
    .cert-sheet::before,
    .cert-sheet::after {
      content: '';
      position: absolute;
      pointer-events: none;
      border: 0.5cqw solid #c9963a;
      inset: 3cqw;
    }
    .cert-sheet::after {
      border-width: 0.15cqw;
      inset: 4.4cqw;
    }
    .cert-corner {
      position: absolute;
      width: 13cqw;
      height: 13cqw;
      color: #c9963a;
    }
    .cert-corner.tl {
      top: 3cqw;
      left: 3cqw;
    }
    .cert-corner.tr {
      top: 3cqw;
      right: 3cqw;
      transform: scaleX(-1);
    }
    .cert-corner.bl {
      bottom: 3cqw;
      left: 3cqw;
      transform: scaleY(-1);
    }
    .cert-corner.br {
      bottom: 3cqw;
      right: 3cqw;
      transform: scale(-1, -1);
    }
    .cert-inner {
      position: absolute;
      inset: 9cqw 10cqw;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
    }
    .cert-om {
      margin: 0;
      letter-spacing: 0.3em;
      text-transform: uppercase;
      font-size: 1.9cqw;
      font-weight: 600;
      color: #a8741f;
    }
    .cert-title {
      margin: 2cqw 0 0;
      font-family: var(--nk-font-display, Fraunces, Georgia, serif);
      font-weight: 600;
      font-size: 6.4cqw;
      line-height: 1.1;
      color: #3b2a3f;
    }
    .cert-lead {
      margin: 4cqw 0 0;
      font-size: 2.4cqw;
      color: #6b5570;
    }
    .cert-name {
      margin: 1.5cqw 0 0;
      font-family: var(--nk-font-display, Fraunces, Georgia, serif);
      font-weight: 600;
      font-size: 13cqw;
      line-height: 1.1;
      background: linear-gradient(90deg, #a86a12, #e8a33d 50%, #a86a12);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
      overflow-wrap: anywhere;
      print-color-adjust: exact;
      -webkit-print-color-adjust: exact;
    }
    .cert-meaning {
      margin: 1cqw 0 0;
      font-family: var(--nk-font-display, Fraunces, Georgia, serif);
      font-style: italic;
      font-size: 3cqw;
    }
    .cert-facts {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 2cqw 6cqw;
      margin: 5cqw 0 0;
    }
    .cert-facts dd {
      margin: 0.5cqw 0 0;
    }
    .cert-facts dt {
      font-size: 1.6cqw;
      letter-spacing: 0.15em;
      text-transform: uppercase;
      color: #a8741f;
      font-weight: 600;
    }
    .cert-facts dd {
      font-size: 2.3cqw;
      font-weight: 600;
    }
    .cert-love {
      margin: 4cqw 0 0;
      font-size: 2.1cqw;
      color: #6b5570;
    }
    .cert-blessings {
      list-style: none;
      margin: 4cqw 0 0;
      padding: 3cqw 0 0;
      border-top: 0.15cqw solid rgba(201, 150, 58, 0.6);
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 2.4cqw 4cqw;
      width: 100%;
      text-align: left;
    }
    .cert-blessings li,
    .cert-all li {
      display: flex;
      flex-direction: column;
      gap: 0.6cqw;
    }
    .cert-b-text {
      font-family: var(--nk-font-display, Fraunces, Georgia, serif);
      font-style: italic;
      font-size: 2cqw;
      line-height: 1.4;
      display: -webkit-box;
      -webkit-line-clamp: 4;
      -webkit-box-orient: vertical;
      overflow: hidden;
      overflow-wrap: anywhere;
    }
    .cert-b-by {
      font-size: 1.7cqw;
      font-weight: 600;
      color: #6b5570;
    }
    .cert-sign {
      margin-top: auto;
      display: flex;
      justify-content: center;
      gap: 10cqw;
      width: 100%;
    }
    .cert-sig {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1cqw;
      font-size: 2.1cqw;
      font-weight: 600;
    }
    .cert-line {
      width: 22cqw;
      border-bottom: 0.15cqw solid #3b2a3f;
      height: 6cqw;
    }
    /* Blessings pages: grows past one sheet when there are many; the printer splits it. */
    .cert-sheet-list {
      aspect-ratio: auto;
      min-height: calc(min(100vw - 32px, 210mm) * 297 / 210);
    }
    .cert-list-inner {
      position: relative;
      inset: auto;
      padding: 10cqw;
    }
    .cert-all {
      list-style: none;
      margin: 4cqw 0 0;
      padding: 0;
      columns: 2;
      column-gap: 5cqw;
      width: 100%;
      text-align: left;
    }
    .cert-all li {
      break-inside: avoid;
      margin-bottom: 3cqw;
    }
    .cert-all .cert-b-text {
      -webkit-line-clamp: unset;
      display: block;
    }

    @media print {
      @page {
        size: A4 portrait;
        margin: 0;
      }
      /* Only while a certificate is on the page (these styles stay loaded after leaving it). */
      body:has(.cert-pages) {
        background: #fff !important;
      }
      body:has(.cert-pages) :is(.no-print, .pub-header, app-footer, .offline-banner) {
        display: none !important;
      }
      .cert-pages {
        display: block;
        padding: 0;
      }
      .cert-name {
        background: none;
        color: #b07a1c;
      }
      .cert-sheet {
        width: 210mm;
        box-shadow: none;
        break-after: page;
        print-color-adjust: exact;
        -webkit-print-color-adjust: exact;
      }
      .cert-sheet:last-child {
        break-after: auto;
      }
      .cert-sheet-list {
        min-height: 297mm;
        overflow: visible;
      }
    }
  `,
})
export class CertificatePage {
  protected readonly i18n = inject(I18n);
  readonly pollId = input.required<string>();
  protected readonly ctx = inject(PollerContext);
  private readonly revealSvc = inject(RevealService);
  private readonly keepsake = inject(KeepsakeService);
  private readonly meta = inject(MetaService);

  /** undefined = loading, null = not revealed (or not readable yet). */
  protected readonly reveal = signal<Reveal | null | undefined>(undefined);
  protected readonly includeAll = signal(true);
  private fetchedFor = '';

  protected readonly blessings = toSignal(
    toObservable(computed(() => (this.reveal() ? this.pollId() : null))).pipe(
      distinctUntilChanged(),
      switchMap((id) => (id ? this.keepsake.approvedBlessings$(id).pipe(catchError(() => of([] as Blessing[]))) : of([] as Blessing[]))),
    ),
    { initialValue: [] as Blessing[] },
  );
  /** On the certificate: the family's pinned wishes, else the first few (oldest first). */
  protected readonly excerpts = computed(() => {
    const all = this.blessings();
    const pinned = all.filter((b) => b.featured);
    return pinned.length ? pinned.slice(0, MAX_FEATURED) : [...all].reverse().slice(0, DEFAULT_EXCERPTS);
  });
  /** Wishes not already on the certificate. */
  protected readonly extraBlessings = computed(() => {
    const on = new Set(this.excerpts().map((b) => b.uid));
    return this.blessings().filter((b) => !on.has(b.uid));
  });

  protected readonly showRashi = computed(() => this.ctx.poll()?.display.showRashi ?? true);
  protected readonly born = computed(() => {
    const p = this.ctx.poll();
    return p?.babyDob && p.display.showDob ? formatDate(p.babyDob, { day: 'numeric', month: 'long', year: 'numeric' }, this.i18n.locale()) : '';
  });
  protected readonly namedOn = computed(() =>
    formatDate(this.reveal()?.revealAt ?? new Date(), { day: 'numeric', month: 'long', year: 'numeric' }, this.i18n.locale()),
  );
  /** "Ananya & Vikram" → two signature lines. */
  protected readonly parents = computed(() => {
    const name = this.ctx.coupleName();
    const parts = name.split(/\s*(?:&|and)\s*/i).filter(Boolean);
    return parts.length === 2 ? parts : [name];
  });

  constructor() {
    effect(() => this.ctx.use(this.pollId()));
    this.meta.set({ title: 'Naming certificate · Naamkaran', description: 'A keepsake of our little one’s naming.' });
    effect(() => {
      const p = this.ctx.poll();
      if (!p) return;
      if (!this.ctx.revealLive()) {
        untracked(() => this.reveal.set(null));
        return;
      }
      const key = `${p.id}|${p.revealAt?.getTime() ?? ''}`;
      if (key === this.fetchedFor) return;
      this.fetchedFor = key;
      untracked(() => {
        this.revealSvc
          .fetchReveal(p.id)
          .then((r) => this.reveal.set(r))
          .catch(() => this.reveal.set(null));
      });
    });
  }

  /** "Mama Raj (Mama)" reads oddly when the name already says it: only add the relation when it adds something. */
  protected by(b: Blessing): string {
    const rel = b.relation ? this.i18n.t(relationShort(b.relation)) : '';
    return rel && !b.name.toLowerCase().includes(rel.toLowerCase()) ? `${b.name} (${rel})` : b.name;
  }

  protected print(): void {
    window.print();
  }
}
