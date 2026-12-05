import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { APP_INFO, DEVELOPER } from '../../core/config/app-info';

/** How to reach us about privacy or the terms. Uses APP_INFO.contactEmail when set. */
@Component({
  selector: 'app-legal-contact',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p>
      For privacy requests, complaints or questions, contact {{ dev.name }}, who runs {{ app.name }}:
    </p>
    <ul>
      @if (app.contactEmail) {
        <li>Email <a [href]="'mailto:' + app.contactEmail">{{ app.contactEmail }}</a></li>
      }
      <li>Or, when signed in, use <strong>Send feedback</strong> in the account menu</li>
      <li>Or use the contact links on the <a routerLink="/about">About page</a></li>
    </ul>
    <p>We'll reply as soon as we can, and act on requests within 30 days.</p>
  `,
})
export class LegalContact {
  protected readonly app = APP_INFO;
  protected readonly dev = DEVELOPER;
}
