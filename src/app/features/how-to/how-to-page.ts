import { ChangeDetectionStrategy, Component, ElementRef, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { TUTORIALS } from './tutorials';

/**
 * How-to videos for parents, streamed from Hosting (`public/tutorials/`). Public at /how-to so couples can
 * watch before signing up, and inside the family portal at /family/how-to. Videos load only on play.
 */
@Component({
  selector: 'app-how-to-page',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="howto">
      <header class="head">
        <div class="eyebrow">How-to videos</div>
        <h1>Naamkaran in a minute</h1>
        <p class="muted">
          Short videos for parents, from signing up to revealing the name. Each one shows every tap on a phone.
        </p>
      </header>

      <ol class="grid">
        @for (t of tutorials; track t.slug; let i = $index) {
          <li class="nk-card tut" [id]="t.slug">
            <video
              [src]="'tutorials/' + t.slug + '.mp4'"
              [poster]="'tutorials/' + t.slug + '.jpg'"
              controls
              playsinline
              preload="none"
              width="540"
              height="960"
              [attr.aria-label]="'Video: ' + t.title"
              (play)="only($event)"
            ></video>
            <div class="meta">
              <span class="num" aria-hidden="true">{{ i + 1 }}</span>
              <div class="grow">
                <h2>{{ t.title }}</h2>
                <p class="muted small">{{ t.blurb }} · {{ t.length }}</p>
              </div>
            </div>
            <details>
              <summary>Steps in this video</summary>
              <ol class="steps">
                @for (s of t.steps; track s) {
                  <li>{{ s }}</li>
                }
              </ol>
            </details>
          </li>
        }
      </ol>
    </main>
  `,
  styles: `
    .howto {
      max-width: 1120px;
      margin: 0 auto;
      padding: 8px 16px 40px;
    }
    .head {
      max-width: 640px;
      margin-bottom: 20px;
    }
    h1 {
      margin: 4px 0 8px;
    }
    .grid {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 20px;
      grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
    }
    .tut {
      display: flex;
      flex-direction: column;
      gap: 12px;
      max-width: 360px;
      width: 100%;
      justify-self: center;
      scroll-margin-top: 80px;
    }
    video {
      display: block;
      width: 100%;
      height: auto;
      aspect-ratio: 9 / 16;
      border-radius: 14px;
      background: #fdf1e3;
      object-fit: cover;
    }
    .meta {
      display: flex;
      gap: 10px;
      align-items: flex-start;
    }
    .num {
      flex: none;
      display: grid;
      place-items: center;
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: var(--nk-marigold);
      color: #2b1d30;
      font-weight: 700;
      font-size: 0.85rem;
    }
    .grow {
      flex: 1;
      min-width: 0;
    }
    h2 {
      margin: 0;
      font-size: 1.1rem;
    }
    .meta p {
      margin: 2px 0 0;
    }
    summary {
      cursor: pointer;
      font-weight: 600;
      font-size: 0.9rem;
      padding: 6px 0;
    }
    .steps {
      margin: 6px 0 0;
      padding-left: 20px;
      display: grid;
      gap: 4px;
      font-size: 0.9rem;
      line-height: 1.45;
    }
  `,
})
export class HowToPage {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly tutorials = TUTORIALS;

  /** One video at a time: starting one pauses the others. */
  protected only(e: Event): void {
    for (const v of this.host.nativeElement.querySelectorAll('video')) if (v !== e.target) v.pause();
  }
}
