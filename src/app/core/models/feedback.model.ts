export const FEEDBACK_TYPES = ['feedback', 'idea', 'bug'] as const;
export type FeedbackType = (typeof FEEDBACK_TYPES)[number];

export const FEEDBACK_TYPE_INFO: Readonly<Record<FeedbackType, { label: string; short: string; icon: string; hint: string; placeholder: string }>> = {
  feedback: {
    label: 'Feedback',
    short: 'Feedback',
    icon: 'chat',
    hint: 'Tell us what you like or what felt confusing',
    placeholder: 'What did you like? What could be easier?',
  },
  idea: {
    label: 'Idea',
    short: 'Idea',
    icon: 'lightbulb',
    hint: 'Suggest a new feature or improvement',
    placeholder: 'What would you like Naamkaran to do?',
  },
  bug: {
    label: 'Bug report',
    short: 'Bug',
    icon: 'bug_report',
    hint: 'Something broken or not working as expected',
    placeholder: 'What happened, and what did you expect? Steps to repeat it help a lot.',
  },
};

export const FEEDBACK_STATUSES = ['new', 'seen', 'done'] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];
export const FEEDBACK_STATUS_LABELS: Readonly<Record<FeedbackStatus, string>> = { new: 'New', seen: 'Seen', done: 'Done' };

/** Where it was sent from: a poller's account menu or the family portal. */
export type FeedbackContext = 'poller' | 'family';

export const FEEDBACK_MIN = 5;
export const FEEDBACK_MAX = 2000;

/** feedback/{id}: written by signed-in Google users, read only by admins. */
export interface Feedback {
  id: string;
  type: FeedbackType;
  message: string;
  page: string;
  context: FeedbackContext;
  coupleId?: string;
  uid: string;
  email: string;
  name: string;
  userAgent: string;
  status: FeedbackStatus;
  createdAt: Date | null;
}
