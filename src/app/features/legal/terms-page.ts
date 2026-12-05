import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { APP_INFO, DEVELOPER } from '../../core/config/app-info';
import { LegalContact } from './legal-contact';

/** /terms: the rules for using Naamkaran. Styles: styles/_legal.scss. */
@Component({
  selector: 'app-terms-page',
  imports: [RouterLink, LegalContact],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="legal">
      <div class="eyebrow">Legal</div>
      <h1>Terms of use</h1>
      <p class="updated">Last updated {{ app.legalUpdated }}</p>

      <p>
        These terms apply when you use {{ app.name }} (naam-karan-c4dc8.web.app), run by {{ dev.name }}, an independent
        developer in India ("we"). By signing in or creating a poll, you agree to them. Our
        <a routerLink="/privacy">Privacy policy</a> explains how we handle your data.
      </p>

      <h2>1. The service</h2>
      <p>
        {{ app.name }} lets parents create polls for their baby's name, invite family and friends to vote and suggest names,
        and reveal the chosen name. It's free to use today. If we add paid features, we'll say clearly what they include and
        cost before you pay.
      </p>

      <h2>2. Who can use it</h2>
      <ul>
        <li>You need to be 18 or older to sign in. A child can take part if a parent records their vote for them.</li>
        <li>Only a baby's parent or legal guardian may register a family and add the baby's details.</li>
        <li>Please give accurate information.</li>
      </ul>

      <h2>3. Your account and your family</h2>
      <ul>
        <li>You sign in with Google. Keep your Google account secure: you're responsible for what's done with it on {{ app.name }}.</li>
        <li>Parents can invite co-parents, helpers and viewers. They act on the family's behalf, so invite only people you trust.</li>
        <li>Share poll links only with family and friends.</li>
        <li>We review new families before they can create polls. We may decline a family, or suspend one that breaks these terms.</li>
      </ul>

      <h2>4. What you add</h2>
      <p>
        Names, messages, suggestions, blessings and photos you add stay yours. You allow us to store them and show them to the
        people your poll's settings allow, only to run {{ app.name }}. Please don't add anything that is:
      </p>
      <ul>
        <li>abusive, hateful, sexual, threatening or unlawful;</li>
        <li>someone else's private information, or a photo you don't have the right to share;</li>
        <li>spam or advertising.</li>
      </ul>
      <p>Parents review suggestions and blessings for their polls. We may also remove content that breaks these rules.</p>
      <p>
        Parents who turn on shagun must enter a UPI ID that belongs to them. Shagun payments are made in the guest's UPI app,
        directly between the guest and the parents. {{ app.name }} isn't a party to them and can't refund, track or reverse them.
      </p>

      <h2>5. Names, meanings and astrology</h2>
      <p>
        The starting syllables (from the rashi and nakshatra) and the meanings and origins of names follow common traditional
        sources. They may contain mistakes, and families' traditions differ. They're a guide, not religious or astrological
        advice. Please check with your elders or family priest before deciding.
      </p>

      <h2>6. Play fair</h2>
      <p>Don't:</p>
      <ul>
        <li>vote more than once, or use scripts or bots to vote, suggest or sign up;</li>
        <li>try to see or change data that isn't yours;</li>
        <li>copy the site's data in bulk, or try to disrupt or overload the service.</li>
      </ul>

      <h2>7. Availability</h2>
      <p>
        {{ app.name }} is provided as it is, on a free hosting plan with daily limits, so it may sometimes be slow or
        unavailable, and features may change. Keep your own copy of anything important: the results spreadsheet and the
        naming certificate are easy to download.
      </p>

      <h2>8. Our responsibility</h2>
      <p>
        We work hard to keep {{ app.name }} reliable and your data safe. As far as the law allows, we aren't responsible for
        indirect losses, or for losses caused by the service being unavailable or by data being lost. Nothing here limits
        rights you have by law that can't be limited.
      </p>

      <h2>9. Ending</h2>
      <p>
        You can stop using {{ app.name }} at any time. Parents can delete their polls, and anyone can ask us to delete their
        data (see the <a routerLink="/privacy">Privacy policy</a>). We may suspend or close an account or family that breaks
        these terms, and we'll tell you why when we reasonably can.
      </p>

      <h2>10. Changes</h2>
      <p>
        We may update these terms. We'll change the date above and, for significant changes, show a notice in the app. If you
        keep using {{ app.name }} after a change, the new terms apply.
      </p>

      <h2>11. Law</h2>
      <p>These terms are governed by the laws of India.</p>

      <h2>12. Contact</h2>
      <app-legal-contact />

      <p class="see-also">See also the <a routerLink="/privacy">Privacy policy</a>.</p>
    </main>
  `,
})
export class TermsPage {
  protected readonly app = APP_INFO;
  protected readonly dev = DEVELOPER;
}
