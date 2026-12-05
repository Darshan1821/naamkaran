import { computed, DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, distinctUntilChanged, of, switchMap } from 'rxjs';
import { effectiveStatus, Vote } from '../../core/models/poll.model';
import { AuthService } from '../../core/services/auth.service';
import { GuestsService } from '../../core/services/guests.service';
import { PrefsSync } from '../../core/services/prefs-sync.service';
import { ToastService } from '../../core/services/toast.service';
import { BellTask } from '../../shared/components/notification-bell/notification-bell';
import { AdminStore } from '../admin/admin-store';
import { Workspace } from '../admin/workspace';

const DAY = 24 * 60 * 60 * 1000;

function read(key: string): number | null {
  try {
    const v = Number(localStorage.getItem(key));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}
function write(key: string, value: number): void {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    /* storage unavailable */
  }
}

/** "in 5 h" / "in 40 min". */
function closesIn(ms: number): string {
  const h = Math.floor(ms / 3_600_000);
  return h >= 1 ? `in ${h} h` : `in ${Math.max(1, Math.round(ms / 60_000))} min`;
}

/**
 * Family portal bell items, following each parent's own notification choices (Settings):
 * suggestions to review, new votes since they last looked, polls closing within a day,
 * and a once-a-day summary. All computed on the device (no server, no extra writes).
 */
@Injectable()
export class FamilyAlerts {
  private readonly ws = inject(Workspace);
  private readonly store = inject(AdminStore);
  private readonly auth = inject(AuthService);
  private readonly sync = inject(PrefsSync);
  private readonly toast = inject(ToastService);

  private readonly now = signal(Date.now());
  private readonly uid = computed(() => this.auth.user()?.uid ?? '');
  private readonly notify = this.sync.notify;
  private readonly seenKey = computed(() => `nk-votes-seen:${this.uid()}`);
  /** When this parent last opened "new votes" (this device). */
  private readonly votesSeenAt = signal<number | null>(null);

  /** Votes are only listened to when a vote alert is switched on. */
  private readonly votes = toSignal(
    toObservable(computed(() => !this.ws.isAdmin && (this.notify().everyVote || this.notify().dailySummary))).pipe(
      distinctUntilChanged(),
      switchMap((on) => (on ? this.store.allVotes$().pipe(catchError(() => of(null))) : of(null))),
    ),
    { initialValue: null as Vote[] | null },
  );

  /** People asking to join an invite-only poll (family portal only; one small listener). */
  private readonly guests = inject(GuestsService);
  private readonly requests = toSignal(
    of(this.ws.isAdmin ? null : this.ws.coupleId).pipe(
      switchMap((id) => (id ? this.guests.requests$(id).pipe(catchError(() => of([]))) : of([]))),
    ),
    { initialValue: [] },
  );
  readonly joinRequests = computed(() => this.requests().length);

  private readonly newVotes = computed(() => {
    const seen = this.votesSeenAt();
    const votes = this.votes();
    if (!votes || seen === null) return 0;
    return votes.filter((v) => (v.createdAt?.getTime() ?? 0) > seen).length;
  });

  readonly tasks = computed<BellTask[]>(() => {
    const n = this.notify();
    const out: BellTask[] = [];
    if (n.newSuggestion) {
      out.push({ icon: 'lightbulb', label: 'Suggestions to review', count: this.store.pendingCount(), link: '/family/suggestions' });
    }
    if (this.joinRequests()) {
      out.push({ icon: 'how_to_reg', label: 'People asking to join', count: this.joinRequests(), link: '/family/guests' });
    }
    if (n.everyVote && this.newVotes()) {
      out.push({
        icon: 'how_to_vote',
        label: this.newVotes() === 1 ? 'New vote since you last looked' : 'New votes since you last looked',
        count: this.newVotes(),
        link: '/family/polls',
        onOpen: () => this.markVotesSeen(),
      });
    }
    if (n.closingSoon) {
      const now = this.now();
      for (const p of this.store.polls() ?? []) {
        const left = (p.closesAt?.getTime() ?? 0) - now;
        if (effectiveStatus(p, now) === 'open' && p.closesAt && left > 0 && left <= DAY) {
          out.push({ icon: 'schedule', label: `“${p.title}” closes ${closesIn(left)}`, count: 1, hideCount: true, link: `/family/polls/${p.id}` });
        }
      }
    }
    return out;
  });

  constructor() {
    if (this.ws.isAdmin) return;
    const t = setInterval(() => this.now.set(Date.now()), 60_000);
    // Each parent's "last looked" time lives on their device; the first visit starts from now.
    effect(() => {
      const uid = this.uid();
      if (!uid) return;
      untracked(() => {
        const key = this.seenKey();
        let seen = read(key);
        if (seen === null) {
          seen = Date.now();
          write(key, seen);
        }
        this.votesSeenAt.set(seen);
      });
    });
    // Once a day, the first time the portal opens with data: "Since yesterday: 7 new votes, 2 suggestions".
    effect(() => {
      const uid = this.uid();
      const votes = this.votes();
      const pending = this.store.pending();
      if (!uid || !this.sync.loaded() || !this.notify().dailySummary || !votes || !pending) return;
      untracked(() => this.dailySummary(uid, votes, pending.filter((s) => (s.createdAt?.getTime() ?? 0) > Date.now() - DAY).length));
    });
    inject(DestroyRef).onDestroy(() => clearInterval(t));
  }

  markVotesSeen(): void {
    const now = Date.now();
    write(this.seenKey(), now);
    this.votesSeenAt.set(now);
  }

  private dailySummary(uid: string, votes: readonly Vote[], newSuggestions: number): void {
    const key = `nk-daily:${uid}`;
    const today = new Date();
    const stamp = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
    if (read(key) === stamp) return;
    write(key, stamp);
    const since = Date.now() - DAY;
    const newVotes = votes.filter((v) => (v.createdAt?.getTime() ?? 0) > since).length;
    if (!newVotes && !newSuggestions) return;
    const parts = [
      newVotes ? `${newVotes} new ${newVotes === 1 ? 'vote' : 'votes'}` : '',
      newSuggestions ? `${newSuggestions} new ${newSuggestions === 1 ? 'suggestion' : 'suggestions'}` : '',
    ].filter(Boolean);
    this.toast.info(`Since yesterday: ${parts.join(' and ')} 🎉`);
  }
}
