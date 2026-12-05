import { Relation } from './relation.model';

/** B5: reactions people who voted can leave on a name (one per person per name). */
export const REACTIONS = ['love', 'wow', 'clap', 'pray', 'hmm'] as const;
export type ReactionKey = (typeof REACTIONS)[number];
export const REACTION_EMOJI: Readonly<Record<ReactionKey, string>> = {
  love: '❤️',
  wow: '😍',
  clap: '👏',
  pray: '🙏',
  hmm: '🤔',
};
/** Spoken / tooltip labels (translated on poll pages). */
export const REACTION_LABELS: Readonly<Record<ReactionKey, string>> = {
  love: 'Love it',
  wow: 'Adorable',
  clap: 'Great choice',
  pray: 'Blessed',
  hmm: 'Not sure',
};

/** polls/{id}/reactions/{uid}: one person's reactions, by name id. */
export interface NameReactions {
  uid: string;
  picks: Record<string, ReactionKey>;
}

export type CommentStatus = 'visible' | 'hidden';

/** polls/{id}/comments/{autoId}: a short note on one name. */
export interface NameComment {
  id: string;
  nameId: string;
  text: string;
  uid: string;
  name: string;
  relation?: Relation;
  status: CommentStatus;
  createdAt: Date | null;
}

export const COMMENT_MAX = 200;
export const COMMENTER_NAME_MAX = 60;

export type ReactionCounts = Partial<Record<ReactionKey, number>>;

/** Per name id: how many of each reaction. */
export function countReactions(all: readonly NameReactions[]): Map<string, ReactionCounts> {
  const out = new Map<string, ReactionCounts>();
  for (const r of all) {
    for (const [nameId, key] of Object.entries(r.picks)) {
      const c = out.get(nameId) ?? {};
      c[key] = (c[key] ?? 0) + 1;
      out.set(nameId, c);
    }
  }
  return out;
}

export function totalReactions(c: ReactionCounts | undefined): number {
  return c ? REACTIONS.reduce((n, k) => n + (c[k] ?? 0), 0) : 0;
}
