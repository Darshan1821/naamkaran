import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  // `title` is also a native attribute: drop it from the host so the browser shows no tooltip.
  host: { '[attr.title]': 'null' },
  imports: [RouterLink, MatButtonModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="nf hero-bg hero-bg-center">
      <div class="inner" animate.enter="enter-up">
        <div class="big name-display gold-text">404</div>
        <h1>{{ title() }}</h1>
        <p class="muted">{{ message() }}</p>
        <a mat-flat-button routerLink="/"><mat-icon>home</mat-icon> Go to home</a>
      </div>
    </main>
  `,
  styles: `
    .nf {
      min-height: 100dvh;
      display: grid;
      place-items: center;
      padding: 24px;
      text-align: center;
    }
    .inner {
      max-width: 460px;
    }
    .big {
      font-size: clamp(5rem, 22vw, 9rem);
      font-weight: 700;
      line-height: 1;
    }
  `,
})
export class NotFound {
  readonly title = input('This page wandered off');
  readonly message = input('We couldn’t find what you were looking for. Check the link and try again.');
}
