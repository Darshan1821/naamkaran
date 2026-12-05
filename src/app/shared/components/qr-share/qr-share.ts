import { Clipboard } from '@angular/cdk/clipboard';
import { TPipe } from '../../../core/i18n/t.pipe';
import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ToastService } from '../../../core/services/toast.service';
import { slugify } from '../../../core/utils/download';

/** Link + Copy, QR code (downloadable PNG), WhatsApp and Web Share. */
@Component({
  selector: 'app-qr-share',
  imports: [TPipe, MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule, MatTooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="share">
      <div class="left">
        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="full-width">
          <mat-label>{{ label() }}</mat-label>
          <input matInput readonly [value]="url()" (focus)="$any($event.target).select()" />
          <button mat-icon-button matSuffix (click)="copy()" [matTooltip]="'Copy link' | t" [attr.aria-label]="'Copy link' | t">
            <mat-icon>content_copy</mat-icon>
          </button>
        </mat-form-field>
        <div class="row share-btns">
          <button mat-flat-button (click)="copy()"><mat-icon>link</mat-icon> {{ 'Copy link' | t }}</button>
          <a mat-stroked-button class="wa" [href]="whatsappHref()" target="_blank" rel="noopener">
            <mat-icon>chat</mat-icon> WhatsApp
          </a>
          @if (canShare) {
            <button mat-stroked-button (click)="nativeShare()"><mat-icon>ios_share</mat-icon> {{ 'Share…' | t }}</button>
          }
        </div>
        <ng-content />
      </div>
      @if (showQr()) {
      <div class="qr">
        @if (qr()) {
          <img [src]="qr()" [alt]="'QR code for ' + url()" width="200" height="200" />
          <button mat-button (click)="downloadQr()"><mat-icon>download</mat-icon> {{ 'Download QR' | t }}</button>
        } @else {
          <span class="skeleton" style="width: 200px; height: 200px"></span>
        }
      </div>
      }
    </div>
  `,
  styles: `
    /* Phones: Copy link spans the width, WhatsApp and Share sit side by side under it. */
    @media (max-width: 599.98px) {
      .share-btns {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
      }
      .share-btns > :first-child {
        grid-column: 1 / -1;
      }
      .share-btns > :last-child:nth-child(2) {
        grid-column: 1 / -1;
      }
    }
    .share {
      display: flex;
      flex-wrap: wrap;
      gap: 24px;
      align-items: flex-start;
    }
    .left {
      flex: 1 1 300px;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .qr {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      padding: 12px;
      border-radius: var(--nk-radius);
      background: #fff;
      border: 1px solid var(--nk-line);
      margin: 0 auto;
    }
    .qr .mat-mdc-button {
      color: #3b2a3f;
    }
    .wa {
      --mat-button-outlined-label-text-color: #1c7c4a;
    }
  `,
})
export class QrShare {
  private readonly clipboard = inject(Clipboard);
  private readonly toast = inject(ToastService);

  readonly url = input.required<string>();
  readonly label = input('Shareable link');
  readonly shareTitle = input('Naamkaran');
  readonly message = input('');
  readonly filename = input('naamkaran');
  readonly showQr = input(true);

  protected readonly qr = signal<string | null>(null);
  protected readonly canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  constructor() {
    effect(() => {
      const url = this.url();
      this.qr.set(null);
      if (!this.showQr()) return;
      import('qrcode')
        // The library is CommonJS: depending on the build its functions sit on the module or on `default`.
        .then((m) => (m.default ?? m).toDataURL(url, { width: 400, margin: 1, color: { dark: '#3B2A3F', light: '#FFFFFF' } }))
        .then(
          (data) => this.qr.set(data),
          (err: unknown) => console.error(err),
        );
    });
  }

  protected whatsappHref(): string {
    const text = this.message() ? `${this.message()}\n${this.url()}` : this.url();
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }

  protected async copy(): Promise<void> {
    let ok = false;
    try {
      await navigator.clipboard.writeText(this.url());
      ok = true;
    } catch {
      ok = this.clipboard.copy(this.url());
    }
    if (ok) this.toast.success('Link copied to clipboard');
    else this.toast.error('Couldn’t copy the link. Please copy it manually.');
  }

  protected async nativeShare(): Promise<void> {
    try {
      await navigator.share({ title: this.shareTitle(), text: this.message(), url: this.url() });
    } catch {
      /* user cancelled */
    }
  }

  protected downloadQr(): void {
    const data = this.qr();
    if (!data) return;
    const a = document.createElement('a');
    a.href = data;
    a.download = `${slugify(this.filename())}-qr.png`;
    a.click();
  }
}
