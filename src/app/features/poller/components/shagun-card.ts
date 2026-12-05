import { Clipboard } from '@angular/cdk/clipboard';
import { ChangeDetectionStrategy, Component, computed, DOCUMENT, effect, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { TPipe } from '../../../core/i18n/t.pipe';
import { ToastService } from '../../../core/services/toast.service';

/**
 * Shagun: the parents' UPI QR after the reveal, if they turned it on. Naamkaran only shows the
 * code; the payment happens in the guest's UPI app, straight to the parents.
 */
@Component({
  selector: 'app-shagun-card',
  imports: [TPipe, MatButtonModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="nk-card shagun" aria-labelledby="shagun-h" animate.enter="enter-up">
      <h2 id="shagun-h"><mat-icon aria-hidden="true">redeem</mat-icon> {{ 'Send shagun' | t }}</h2>
      <p class="muted">{{ 'Want to bless {baby} with shagun? Scan this with any UPI app.' | t: { baby: babyName() } }}</p>
      <div class="sg-qr">
        @if (qr(); as src) {
          <img [src]="src" width="200" height="200" [alt]="'UPI QR code for {name}' | t: { name: payee() }" />
        } @else {
          <div class="sg-ph" aria-hidden="true"></div>
        }
      </div>
      <p class="sg-to">
        @if (upiName()) { <strong>{{ upiName() }}</strong><br /> }
        <span class="sg-id">{{ upiId() }}</span>
      </p>
      <div class="row sg-actions">
        @if (touch) {
          <a mat-flat-button [href]="link()"><mat-icon>account_balance_wallet</mat-icon> {{ 'Pay with a UPI app' | t }}</a>
        }
        <button mat-stroked-button type="button" (click)="copy()"><mat-icon>content_copy</mat-icon> {{ 'Copy UPI ID' | t }}</button>
      </div>
      <p class="muted small sg-note">
        {{ 'The money goes straight to the parents. Naamkaran never handles it. Check the name in your UPI app before you pay.' | t }}
      </p>
    </section>
  `,
  styles: `
    .shagun {
      text-align: center;
      margin: 16px auto 0;
      max-width: 440px;
    }
    .shagun h2 {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
    }
    .sg-qr img,
    .sg-ph {
      display: block;
      width: 200px;
      height: 200px;
      margin: 0 auto;
      border-radius: 12px;
      background: #fff;
    }
    .sg-to {
      margin: 12px 0;
    }
    .sg-id {
      font-family: ui-monospace, monospace;
      word-break: break-all;
    }
    .sg-actions {
      justify-content: center;
    }
    .sg-note {
      margin: 12px 0 0;
    }
  `,
})
export class ShagunCard {
  readonly upiId = input.required<string>();
  readonly upiName = input('');
  readonly babyName = input.required<string>();

  private readonly toast = inject(ToastService);
  private readonly clipboard = inject(Clipboard);
  /** A phone can't scan its own screen, so phones also get a button that opens the UPI app. */
  protected readonly touch = !!inject(DOCUMENT).defaultView?.matchMedia?.('(pointer: coarse)').matches;

  protected readonly payee = computed(() => this.upiName() || this.upiId());
  protected readonly link = computed(() => {
    // Usual UPI QR order (pa, pn, …). Some apps don't decode %40, so the @ in the ID stays as it is.
    const enc = (v: string) => encodeURIComponent(v).replace(/%40/g, '@');
    const parts = [`pa=${enc(this.upiId())}`];
    if (this.upiName()) parts.push(`pn=${enc(this.upiName())}`);
    parts.push('cu=INR', `tn=${enc(`Shagun for ${this.babyName()}`.slice(0, 50))}`);
    return `upi://pay?${parts.join('&')}`;
  });
  protected readonly qr = signal<string | null>(null);

  constructor() {
    effect(() => {
      const url = this.link();
      import('qrcode')
        .then((m) => (m.default ?? m).toDataURL(url, { width: 400, margin: 1, color: { dark: '#3B2A3F', light: '#FFFFFF' } }))
        .then((src) => this.qr.set(src))
        .catch(() => this.qr.set(null));
    });
  }

  protected async copy(): Promise<void> {
    let ok = false;
    try {
      await navigator.clipboard.writeText(this.upiId());
      ok = true;
    } catch {
      ok = this.clipboard.copy(this.upiId());
    }
    if (ok) this.toast.success('UPI ID copied');
  }
}
