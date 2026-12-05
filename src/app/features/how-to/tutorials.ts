/** The how-to videos in `public/tutorials/<slug>.mp4` (+ `.jpg` poster). Recorded by tools/tutorials/record.sh. */
export interface Tutorial {
  slug: string;
  title: string;
  blurb: string;
  length: string;
  steps: string[];
}

export const TUTORIALS: readonly Tutorial[] = [
  {
    slug: 'register-as-a-couple',
    title: 'Register as a couple',
    blurb: 'Sign up once to create naming polls',
    length: '0:52',
    steps: [
      'On the home page, tap “Parents: start your own naming poll”.',
      'Continue with Google and pick your account.',
      'Fill in both parents’ names, family name, city and phone.',
      'Choose a colour for your family’s pages.',
      'Confirm you’re the parent, then tap “Submit for approval”.',
      'The Naamkaran team approves you, usually within a day.',
    ],
  },
  {
    slug: 'register-a-baby',
    title: 'Register your baby',
    blurb: 'Birth details and traditional syllables',
    length: '0:58',
    steps: [
      'Open Babies and tap “Add baby”.',
      'Add a nickname, place of birth and sex.',
      'Enter the date and time of birth.',
      'Choose the rashi and nakshatra.',
      'Check the suggested starting syllables. Add or remove any.',
      'Tap “Add baby”.',
    ],
  },
  {
    slug: 'create-a-poll',
    title: 'Create a naming poll',
    blurb: 'Shortlist names and share with family',
    length: '1:25',
    steps: [
      'Open your baby’s page and tap “Create poll”.',
      'Add a title, a welcome note and, if you like, a closing date.',
      'Check the voting rules (filled in from your family settings).',
      'Add your names, or paste many at once, one per line.',
      'Review, then tap “Publish”.',
      'Open the Share tab to copy the link or send it on WhatsApp.',
    ],
  },
  {
    slug: 'close-a-poll',
    title: 'Close a poll',
    blurb: 'Stop voting when you’re ready',
    length: '0:56',
    steps: [
      'Open your poll. The Results tab shows votes and insights.',
      'Open the Settings tab and tap “Close poll”.',
      'Confirm. Guests can no longer vote or suggest names.',
      'You can reopen it any time before the reveal.',
      'Tip: set a closing date and the poll closes on its own.',
    ],
  },
  {
    slug: 'reveal-the-name',
    title: 'Reveal the baby’s name',
    blurb: 'Share the chosen name with a celebration',
    length: '1:18',
    steps: [
      'Open your poll and the Reveal tab.',
      'Type the final name or pick it from the poll.',
      'Add a message from the parents.',
      'Choose the look: envelope or simple, and a celebration.',
      'Tap “Reveal now”, or schedule it for the naming ceremony.',
      'Share the reveal link. Guests tap the envelope to see the name.',
    ],
  },
  {
    slug: 'manage-poll-settings',
    title: 'Manage poll settings',
    blurb: 'Dates, rules and what guests see',
    length: '1:08',
    steps: [
      'Open your poll and the Settings tab.',
      'Close the poll, move it back to draft, or add a cover photo.',
      'Change the title, note or closing date.',
      'Set how many names each person can pick and whether they can change their vote.',
      'Choose who sees the results, and what guests see on the poll page.',
      'Tap “Save settings”.',
    ],
  },
];
