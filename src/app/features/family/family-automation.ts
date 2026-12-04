import { computed, DestroyRef, effect, inject, Injectable, untracked } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, distinctUntilChanged, of, switchMap } from 'rxjs';
import { startsWithSyllable } from '../../core/data/jyotish.data';
import { Suggestion } from '../../core/models/poll.model';
import { SuggestionsService } from '../../core/services/suggestions.service';
import { nameKey } from '../../core/utils/name-utils';
import { AdminStore } from '../admin/admin-store';
import { Workspace } from '../admin/workspace';

export const DECLINED_REASON = 'Thank you for the idea! The parents have already decided on this one. 💛';

/**
 * Family portal only: applies the family's suggestion settings while a parent has the portal open
 * (the Spark plan has no server functions). Declined names are rejected kindly; "auto-add" approves
 * suggestions that match. Each one is re-checked on the server first, so two open devices don't
 * add the same name twice.
 */
@Injectable()
export class FamilyAutomation {
  private readonly ws = inject(Workspace);
  private readonly store = inject(AdminStore);
  private readonly suggestions = inject(SuggestionsService);

  private readonly prefs = computed(() => (this.ws.canModerate() ? (this.ws.couple()?.prefs?.suggestions ?? null) : null));
  private readonly autoAdd = computed(() => this.prefs()?.autoAdd ?? 'off');
  /** Existing names per poll; only listened to while auto-add is on. */
  private readonly nameKeys = toSignal(
    toObservable(computed(() => this.autoAdd() !== 'off')).pipe(
      distinctUntilChanged(),
      switchMap((on) => (on ? this.store.nameKeys$().pipe(catchError(() => of(null))) : of(null))),
    ),
    { initialValue: null },
  );
  private readonly handled = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private running = false;

  constructor() {
    if (this.ws.isAdmin) return;
    effect(() => {
      const pending = this.store.pending();
      const prefs = this.prefs();
      const keys = this.nameKeys();
      if (!pending?.length || !prefs) return;
      if (!prefs.blocked.length && prefs.autoAdd === 'off') return;
      if (prefs.autoAdd !== 'off' && !keys) return; // wait for the name lists
      untracked(() => this.schedule());
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  /** Small random delay: batches bursts and staggers two open devices. */
  private schedule(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.run(), 1500 + Math.random() * 2500);
  }

  private async run(): Promise<void> {
    if (this.running) return;
    const prefs = this.prefs();
    const pending = (this.store.pending() ?? []).filter((s) => !this.handled.has(s.id));
    if (!prefs || !pending.length) return;
    this.running = true;
    try {
      const blocked = new Set(prefs.blocked);
      const keys = this.nameKeys();
      const decline: Suggestion[] = [];
      const add: Suggestion[] = [];
      const addedKeys = new Set<string>();
      for (const s of pending) {
        const key = nameKey(s.name);
        const poll = this.store.pollById().get(s.pollId);
        if (!poll) continue;
        if (blocked.has(key)) {
          decline.push(s);
          continue;
        }
        if (prefs.autoAdd === 'off' || !keys) continue;
        const onBallot = keys.get(s.pollId)?.has(key) || addedKeys.has(`${s.pollId}|${key}`);
        if (onBallot) continue; // leave duplicates for the parents to decide
        if (prefs.autoAdd === 'all' || startsWithSyllable(s.name, poll.syllables)) {
          add.push(s);
          addedKeys.add(`${s.pollId}|${key}`);
        }
      }
      [...decline, ...add].forEach((s) => this.handled.add(s.id));
      const live = async (list: Suggestion[]): Promise<Suggestion[]> => {
        const ok = await Promise.all(list.map((s) => this.suggestions.stillPending(s)));
        return list.filter((_, i) => ok[i]);
      };
      const toDecline = await live(decline);
      if (toDecline.length) await this.suggestions.reject(toDecline, DECLINED_REASON, true);
      const toAdd = await live(add);
      if (toAdd.length) {
        await this.suggestions.approve(
          toAdd.map((s) => ({ suggestion: s, name: s.name, meaning: s.meaning, syllables: this.store.pollById().get(s.pollId)?.syllables ?? [] })),
          true,
        );
      }
    } catch (err) {
      console.warn('Automatic suggestion handling failed', err);
    } finally {
      this.running = false;
    }
  }
}
