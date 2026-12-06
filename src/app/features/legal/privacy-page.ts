import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { APP_INFO, DEVELOPER } from '../../core/config/app-info';
import { AnalyticsService } from '../../core/services/analytics.service';
import { LegalContact } from './legal-contact';

/** /privacy: what Naamkaran collects, who sees it, and people's choices. Styles: styles/_legal.scss. */
@Component({
  selector: 'app-privacy-page',
  imports: [RouterLink, LegalContact],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="legal">
      <div class="eyebrow">Legal</div>
      <h1>Privacy policy</h1>
      <p class="updated">Last updated {{ app.legalUpdated }}</p>

      <p>
        {{ app.name }} helps families choose a baby's name together. It is run by {{ dev.name }}, an independent developer
        in India ("we"). This page explains what we collect, why, who can see it, and what you can do about it. It's written
        to follow India's Digital Personal Data Protection Act, 2023.
      </p>

      <section class="summary nk-card">
        <h2>The short version</h2>
        <ul>
          <li>We collect only what's needed to run naming polls: your Google name and email, the family and baby details parents enter, and the votes, suggestions, guesses and wishes people leave.</li>
          <li><strong>The family running a poll can see who voted and which names each person picked.</strong> Other guests can't.</li>
          <li>No ads. We don't sell or rent your data, and we don't use it to train AI.</li>
          <li>We count which pages are used with Google Analytics, without your name, email or poll details. You can turn it off.</li>
          <li>Parents can delete a poll, and everything in it, at any time. Ask us to delete anything else.</li>
        </ul>
      </section>

      <h2>1. What we collect</h2>
      <h3>When you sign in</h3>
      <p>Your Google account's name, email address, profile photo link and an account ID. We never see your Google password.</p>
      <h3>Parents and their family</h3>
      <ul>
        <li>The family profile: parents' names, family name, city, contact email, phone (optional), any note to the {{ app.name }} team, and how your poll pages look.</li>
        <li>People you invite to help (co-parents, helpers, viewers): their email address and role.</li>
        <li>Your guest list, if you make a poll invite-only: the email addresses you add, and whether each person may vote.</li>
        <li>Your baby: nickname, sex, date, time and place of birth, rashi, nakshatra, pada, starting syllables and, later, the chosen name.</li>
        <li>Your polls: title, welcome message, the names and meanings, settings, a cover photo if you add one, and the reveal message.</li>
        <li>Shagun, only if you turn it on: the UPI ID and payee name you enter for the QR code on your reveal page.</li>
      </ul>
      <h3>Guests who vote</h3>
      <ul>
        <li>The names you pick, and when you voted or changed your vote.</li>
        <li>How you're related to the baby and the name you'd like the family to see, if you give them.</li>
        <li>Whether you chose to appear on the "who has voted" list.</li>
        <li>If a poll is invite-only and you ask to join: your email, the name and relation you give, and which poll you asked about. Only that family sees it.</li>
        <li>Your browser type, which helps the family spot misuse.</li>
        <li>Names you suggest (with their meaning), your private guess, and the blessing you leave after the reveal.</li>
        <li>If the parents turn them on: your reactions to names and the comments you leave, with the name and relation you give.</li>
      </ul>
      <p>Parents can also record a vote for someone without a Google account. Then we keep the name the parent types in, the picks and an optional note.</p>
      <p>
        If the parents run a final round, your round 1 vote is kept for the family and you vote again on their shortlist. Other
        voters may see how many round 1 votes each shortlisted name got, never who voted for what.
      </p>
      <h3>Feedback</h3>
      <p>If you send feedback: your message, the page you were on, your browser type, and your name and email.</p>
      <h3>Preferences and your device</h3>
      <p>
        Text size, theme, motion and notification choices are saved in your account and on your device, and the language you pick for poll pages on your device. Your browser also
        keeps a short list of polls you recently opened. We don't use advertising cookies.
      </p>
      <h3>Shagun payments</h3>
      <p>
        If the parents turn on shagun, the reveal page shows a UPI QR code for their account. Payments happen in your own UPI app,
        straight to the parents. {{ app.name }} never receives, holds or sees the money, the amount or your payment details.
      </p>
      <h3>Usage stats</h3>
      <p>
        Unless you turn it off, Google Analytics counts which kinds of page are opened (for example "a poll's results
        page", never which poll), a few actions (a family registered, a poll published, a vote cast, a name revealed),
        and general device details such as browser, screen size, language and approximate country. It sets a cookie with
        a random ID to tell visits apart. We don't send it your name, email, account ID, poll IDs, invite links, poll
        titles, baby details or votes, and Google signals and ad personalisation are off.
      </p>

      <h2>2. Why we use it</h2>
      <ul>
        <li>To run the poll: one vote per person, results as the parents choose, the reveal and the naming certificate.</li>
        <li>To let parents and the people they invite manage their family's polls. We review new families before they can create polls.</li>
        <li>To keep the service safe, for example by checking that requests come from the real app and spotting fake votes or spam.</li>
        <li>To understand which features are used, so we can improve them (usage stats).</li>
        <li>To reply to your feedback and requests.</li>
      </ul>

      <h2>3. Who can see what</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th scope="col">Who</th><th scope="col">What they can see</th></tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Anyone with the poll link</th>
              <td>
                The poll's title and welcome message, the names and meanings, the baby details the parents chose to show
                (they can hide the date of birth, rashi and nakshatra), the cover photo, results if the parents allow it, the
                revealed name, approved blessings, the parents' UPI ID and payee name if they turned on shagun, and the number of voters. The "who has voted" list shows only people who
                chose to be on it, with their name and relation, never their picks.
              </td>
            </tr>
            <tr>
              <th scope="row">People who voted in the same poll</th>
              <td>
                If the parents turned on reactions and comments: everyone's reactions to the names (as counts) and the comments
                people left, with the name and relation they gave. Not who voted for what.
              </td>
            </tr>
            <tr>
              <th scope="row">The family running the poll</th>
              <td>
                Everything in their own polls, including each voter's name, email, photo, relation and the names they picked;
                suggestions with who sent them; guesses; reactions and comments; and all blessings. This covers the parents and anyone they invite as a
                co-parent, helper or viewer. They can download the results and voters as a spreadsheet.
              </td>
            </tr>
            <tr>
              <th scope="row">{{ app.name }} admin</th>
              <td>All data, used only to run the service, help families and remove misuse.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>Other guests never see your picks, your email or your guess.</p>

      <h2>4. Services we use</h2>
      <ul>
        <li>
          <strong>Google Firebase</strong> (sign-in, database and hosting) stores and serves the data. It's kept in Google's
          data centres, which may be outside India.
        </li>
        <li>
          <strong>Google reCAPTCHA / Fraud Defense</strong> checks that requests come from the real {{ app.name }} app. Google
          may process information about your device and browser to do this.
        </li>
        <li><strong>Google Fonts</strong> supplies the page fonts, so Google sees your IP address when they load.</li>
        <li>
          <strong>Google Analytics</strong> counts page visits and the few actions listed above. It isn't used when your
          browser sends a "Do Not Track" or Global Privacy Control signal.
        </li>
        <li>When you share a link through WhatsApp or your phone's share menu, that app's own privacy policy applies.</li>
      </ul>
      <p>
        Google's use of data is covered by the
        <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Google Privacy Policy</a>.
      </p>

      <h2>5. How long we keep it</h2>
      <ul>
        <li>A poll's data stays until the parents delete the poll. Deleting it removes its names, votes, suggestions, guesses, blessings and reveal.</li>
        <li>The family profile and babies stay until the family asks us to delete them.</li>
        <li>Feedback stays until we've dealt with it, and we may delete it at any time.</li>
        <li>What's saved on your device stays until you clear your browser's site data.</li>
        <li>Usage stats are kept by Google Analytics for 2 months, then deleted.</li>
      </ul>
      <p>We don't keep separate copies or backups beyond what Firebase itself stores.</p>

      <h2>6. Children</h2>
      <p>
        A baby's details are entered by a parent or guardian, who confirms that they are one when they register. We use them
        only to run that family's polls. {{ app.name }} is meant for adults. A child can still take part: a parent can record
        their vote for them.
      </p>

      <h2>7. Your choices and rights</h2>
      <ul>
        <li><strong>See and correct.</strong> Parents can edit their family, baby and poll details. Guests can change their vote while a poll allows it, and their name and relation on their profile.</li>
        <li><strong>Delete.</strong> Parents can delete a poll themselves. To delete a whole family account, or to remove your vote, suggestion or blessing from a poll, ask the family or contact us. We'll act within 30 days.</li>
        <li><strong>Turn off usage stats.</strong> Use the switch below, or "Share anonymous usage stats" under Your privacy on your profile or in the family portal's Settings. It applies to that device.</li>
        <li><strong>Withdraw consent.</strong> You can stop using {{ app.name }} and ask us to delete your data. You can sign out at any time.</li>
        <li><strong>Complain.</strong> Contact us first. If we don't resolve it, you can approach the Data Protection Board of India.</li>
      </ul>
      @if (analytics.available) {
        <label class="opt">
          <input type="checkbox" [checked]="analytics.enabled()" (change)="toggle($event)" />
          Share anonymous usage stats from this device
        </label>
      }

      <h2>8. Security</h2>
      <p>
        Sign-in uses Google, each family's data is protected by database rules that let only that family (and the admin)
        read it, and App Check blocks requests that don't come from the real app. No system is perfectly secure, so please
        only share poll links with people you know.
      </p>

      <h2>9. Changes</h2>
      <p>
        If this policy changes, we'll update this page and its date. For significant changes, we'll also show a notice in
        the app.
      </p>

      <h2>10. Contact</h2>
      <app-legal-contact />

      <p class="see-also">See also the <a routerLink="/terms">Terms of use</a>.</p>
    </main>
  `,
})
export class PrivacyPage {
  protected readonly app = APP_INFO;
  protected readonly dev = DEVELOPER;
  protected readonly analytics = inject(AnalyticsService);

  protected toggle(e: Event): void {
    this.analytics.setEnabled((e.target as HTMLInputElement).checked);
  }
}
