import { DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { doc, onSnapshot, serverTimestamp, setDoc, Unsubscribe } from 'firebase/firestore';
import { FIRESTORE } from '../firebase/firebase';
import { isRelation, Relation } from '../models/relation.model';
import { toDate } from '../utils/firestore-rx';
import { AuthService } from './auth.service';
import { Prefs, PrefsService, sanitize } from './prefs.service';

/** How the family sees this person on their votes. */
export interface VoterIdentity {
  displayName?: string;
  relation?: Relation;
  /** Happy to appear in "who voted" lists (only on polls whose family turned them on). */
  listed?: boolean;
}

/** Family portal alerts, per person (each parent chooses their own). */
export interface NotifyPrefs {
  newSuggestion: boolean;
  everyVote: boolean;
  dailySummary: boolean;
  closingSoon: boolean;
}
export const DEFAULT_NOTIFY: NotifyPrefs = { newSuggestion: true, everyVote: false, dailySummary: true, closingSoon: true };

function readNotify(v: unknown): NotifyPrefs {
  const n = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const b = (k: keyof NotifyPrefs): boolean => (typeof n[k] === 'boolean' ? (n[k] as boolean) : DEFAULT_NOTIFY[k]);
  return { newSuggestion: b('newSuggestion'), everyVote: b('everyVote'), dailySummary: b('dailySummary'), closingSoon: b('closingSoon') };
}

/**
 * Syncs comfort preferences with `users/{uid}` for signed-in Google accounts (newer change wins)
 * and holds the voter identity ("Nani (Asha)", relation). Device-first: PrefsService works alone.
 */
@Injectable({ providedIn: 'root' })
export class PrefsSync {
  private readonly db = inject(FIRESTORE);
  private readonly auth = inject(AuthService);
  private readonly prefs = inject(PrefsService);

  /** undefined while loading / signed out. */
  readonly identity = signal<VoterIdentity | undefined>(undefined);
  /** Family portal alerts (defaults until the account doc loads). */
  readonly notify = signal<NotifyPrefs>(DEFAULT_NOTIFY);
  /** The account doc has loaded at least once. */
  readonly loaded = signal(false);
  private uid: string | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private unsub: Unsubscribe | undefined;
  /** A change made here hasn't been uploaded yet (don't overwrite it with the server copy). */
  private pending = false;
  /** Last server `updatedAt` seen (-1 = none yet for this account). */
  private lastRemote = -1;

  constructor() {
    effect(() => {
      const u = this.auth.user();
      const uid = u && this.auth.isGoogleUser() ? u.uid : null;
      untracked(() => this.listen(uid));
    });
    // Debounced upload of changes made on this device.
    effect(() => {
      if (this.prefs.localChange() === 0) return;
      untracked(() => {
        this.pending = true;
        this.schedule();
      });
    });
    inject(DestroyRef).onDestroy(() => {
      this.unsub?.();
      clearTimeout(this.timer);
    });
  }

  /** Saves how the family sees this person (and the current preferences). */
  async saveIdentity(identity: VoterIdentity): Promise<void> {
    if (!this.uid) throw new Error('Sign in first');
    const clean: VoterIdentity = {};
    const name = identity.displayName?.trim().slice(0, 60);
    if (name) clean.displayName = name;
    if (identity.relation && isRelation(identity.relation)) clean.relation = identity.relation;
    if (identity.listed) clean.listed = true;
    this.identity.set(clean);
    await this.write(clean);
  }

  /** Saves the family-portal alert choices for this account. */
  async saveNotify(n: NotifyPrefs): Promise<void> {
    if (!this.uid) throw new Error('Sign in first');
    this.notify.set(n);
    await setDoc(doc(this.db, 'users', this.uid), { notify: { ...n }, updatedAt: serverTimestamp() }, { mergeFields: ['notify', 'updatedAt'] });
  }

  private listen(uid: string | null): void {
    if (uid === this.uid) return;
    this.unsub?.();
    this.unsub = undefined;
    this.uid = uid;
    this.identity.set(undefined);
    this.notify.set(DEFAULT_NOTIFY);
    this.loaded.set(false);
    this.lastRemote = -1;
    if (!uid) return;
    this.unsub = onSnapshot(
      doc(this.db, 'users', uid),
      (snap) => {
        // Our own write echoing back before the server stamps it: wait for the confirmed copy.
        if (snap.metadata.hasPendingWrites) return;
        const d = snap.data() ?? {};
        const id = (d['identity'] ?? {}) as Record<string, unknown>;
        this.identity.set({
          displayName: typeof id['displayName'] === 'string' ? id['displayName'] : undefined,
          relation: isRelation(id['relation']) ? id['relation'] : undefined,
          listed: id['listed'] === true ? true : undefined,
        });
        this.notify.set(readNotify(d['notify']));
        this.loaded.set(true);
        const remoteAt = toDate(d['updatedAt'])?.getTime() ?? 0;
        const remotePrefs = d['prefs'] ? sanitize(d['prefs'] as Partial<Record<keyof Prefs, unknown>>) : null;
        if (this.lastRemote < 0) {
          // First copy for this account: the newer side wins (device clock vs server clock, once).
          this.lastRemote = remoteAt;
          if (remotePrefs && remoteAt > this.prefs.updatedAt) this.prefs.applyRemote(remotePrefs, remoteAt);
          else if (this.prefs.updatedAt > remoteAt) {
            this.pending = true;
            this.schedule();
          }
          return;
        }
        // Later copies: a change from another device (or our own upload coming back).
        if (remoteAt > this.lastRemote) {
          this.lastRemote = remoteAt;
          if (remotePrefs && !this.pending) this.prefs.applyRemote(remotePrefs, remoteAt);
        }
      },
      (err) => console.warn('Preferences sync unavailable', err),
    );
  }

  private schedule(): void {
    if (!this.uid) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.write().then(
        () => (this.pending = false),
        (err: unknown) => console.warn('Preferences not saved to your account', err),
      );
    }, 800);
  }

  private async write(identity?: VoterIdentity): Promise<void> {
    if (!this.uid) return;
    const data: Record<string, unknown> = { prefs: this.prefs.snapshot(), updatedAt: serverTimestamp() };
    if (identity) data['identity'] = identity;
    // mergeFields replaces these top-level maps whole (so a cleared relation really goes away).
    await setDoc(doc(this.db, 'users', this.uid), data, { mergeFields: Object.keys(data) });
  }
}
