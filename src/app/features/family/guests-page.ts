import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { catchError, of, switchMap } from 'rxjs';
import { EMAIL_PATTERN, Guest, guestKey, GuestStatus } from '../../core/models/guest.model';
import { relationShort } from '../../core/models/relation.model';
import { BreadcrumbService } from '../../core/services/breadcrumb.service';
import { GuestsService } from '../../core/services/guests.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../shared/components/confirm-dialog/confirm-dialog';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { Skeleton } from '../../shared/components/skeleton/skeleton';
import { AdminStore } from '../admin/admin-store';
import { Workspace } from '../admin/workspace';

/** Most addresses accepted in one go (Firestore batches are chunked in the service). */
const MAX_ADD = 300;

/**
 * The family's guest list for invite-only polls: requests to approve or decline, adding people by
 * email (or everyone who voted before), and the list itself.
 */
@Component({
  selector: 'app-guests-page',
  imports: [PageHeader, Skeleton, RouterLink, ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'page page-narrow' },
  template: `
    <app-page-header title="Guest list" subtitle="Who can vote on your invite-only polls" [eyebrow]="ws.isAdmin ? 'Couple' : 'Family portal'" />

    <section class="nk-card gl-sec gl-intro">
      <p class="muted">
        Only polls set to <strong>Who can vote → Only people on our guest list</strong> use this list (poll Settings tab). Anyone can still see
        those polls and the reveal; voting, suggesting names and guessing need your OK.
      </p>
      @if (invitePolls().length) {
        <p class="small">
          Invite-only now:
          @for (p of invitePolls(); track p.id; let last = $last) {
            <a [routerLink]="ws.pollLink(p.id)">{{ p.title }}</a>@if (!last) {, }
          }
        </p>
      } @else {
        <p class="small muted">None of your polls is invite-only at the moment.</p>
      }
    </section>

    @if (guests() === undefined) {
      <app-skeleton variant="block" [count]="2" [height]="160" />
    } @else {
      <section class="nk-card gl-sec" aria-labelledby="req-h">
        <h2 id="req-h">Asking to join @if (requests().length) { <span class="count">{{ requests().length }}</span> }</h2>
        @for (g of requests(); track g.email) {
          <div class="gl-row">
            <span class="grow">
              <strong>{{ g.name || g.email }}</strong>
              @if (g.relation) { <span class="tag">{{ short(g.relation) }}</span> }
              <span class="muted small gl-sub">{{ g.email }}@if (pollTitle(g.pollId); as t) { · asked on “{{ t }}” }</span>
            </span>
            @if (ws.canModerate()) {
              <button mat-button type="button" (click)="set(g, 'declined')" [disabled]="busy()">Decline</button>
              <button mat-flat-button type="button" (click)="set(g, 'approved')" [disabled]="busy()">Let them vote</button>
            }
          </div>
        } @empty {
          <p class="muted small">No requests right now. When someone opens an invite-only poll and asks to join, they appear here (and in the bell).</p>
        }
      </section>

      @if (ws.canModerate()) {
        <section class="nk-card gl-sec" aria-labelledby="add-h">
          <h2 id="add-h">Add people</h2>
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="gl-emails">
            <mat-label>Google email addresses</mat-label>
            <textarea matInput [formControl]="emails" rows="3" placeholder="nani.sharma@gmail.com, mama@gmail.com"></textarea>
            <mat-hint>One per line, or separated by commas. They sign in with this Google account to vote.</mat-hint>
          </mat-form-field>
          @if (parsed().bad.length) {
            <p class="form-err small" role="alert">Not an email: {{ parsed().bad.slice(0, 5).join(', ') }}@if (parsed().bad.length > 5) { … }</p>
          }
          <div class="gl-actions">
            @if (pastVoters().length) {
              <button mat-stroked-button type="button" (click)="addPastVoters()" [disabled]="busy()">
                <mat-icon>history</mat-icon> Add everyone who voted before ({{ pastVoters().length }})
              </button>
            }
            <span class="grow"></span>
            <button mat-flat-button type="button" (click)="addTyped()" [disabled]="busy() || !parsed().ok.length || parsed().bad.length > 0">
              @if (busy()) { <mat-spinner diameter="16" strokeWidth="2.5" /> }
              Add {{ parsed().ok.length || '' }}
            </button>
          </div>
        </section>
      }

      <section class="nk-card gl-sec" aria-labelledby="list-h">
        <h2 id="list-h">Can vote <span class="count">{{ approved().length }}</span></h2>
        @if (approved().length > 8) {
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="gl-search">
            <mat-label>Search</mat-label>
            <mat-icon matPrefix>search</mat-icon>
            <input matInput [value]="search()" (input)="search.set($any($event.target).value)" />
          </mat-form-field>
        }
        @for (g of shownApproved(); track g.email) {
          <div class="gl-row">
            <span class="grow">
              <strong>{{ g.name || g.email }}</strong>
              @if (g.relation) { <span class="tag">{{ short(g.relation) }}</span> }
              @if (g.name) { <span class="muted small gl-sub">{{ g.email }}</span> }
            </span>
            @if (ws.canModerate()) {
              <button mat-icon-button type="button" (click)="remove(g)" [disabled]="busy()" [attr.aria-label]="'Remove ' + (g.name || g.email)">
                <mat-icon>person_remove</mat-icon>
              </button>
            }
          </div>
        } @empty {
          <p class="muted small">Nobody yet. Add people above, or let them in when they ask.</p>
        }
      </section>

      @if (declined().length) {
        <details class="nk-card gl-sec">
          <summary>Declined ({{ declined().length }})</summary>
          @for (g of declined(); track g.email) {
            <div class="gl-row">
              <span class="grow">
                <strong>{{ g.name || g.email }}</strong>
                <span class="muted small gl-sub">{{ g.email }}</span>
              </span>
              @if (ws.canModerate()) {
                <button mat-button type="button" (click)="set(g, 'approved')" [disabled]="busy()">Let them vote</button>
                <button mat-icon-button type="button" (click)="remove(g)" [disabled]="busy()" [attr.aria-label]="'Remove ' + (g.name || g.email)">
                  <mat-icon>delete</mat-icon>
                </button>
              }
            </div>
          }
        </details>
      }
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 16px;
    }
    .gl-intro p {
      margin: 0 0 8px;
    }
    .gl-sec h2 {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0 0 8px;
      font-size: 1.1rem;
    }
    .count {
      font-size: 0.8rem;
      padding: 1px 8px;
      border-radius: 999px;
      background: color-mix(in srgb, var(--nk-marigold) 24%, var(--nk-surface));
    }
    .gl-row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 0;
      border-top: 1px solid var(--nk-line);
    }
    .grow {
      flex: 1;
      min-width: 0;
    }
    .gl-sub {
      display: block;
      overflow-wrap: anywhere;
    }
    .tag {
      margin-left: 6px;
    }
    .gl-emails,
    .gl-search {
      width: 100%;
    }
    .gl-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      margin-top: 12px;
    }
    summary {
      cursor: pointer;
      font-weight: 600;
      min-height: 44px;
      display: flex;
      align-items: center;
    }
  `,
})
export class GuestsPage {
  readonly coupleId = input.required<string>();
  protected readonly ws = inject(Workspace);
  private readonly store = inject(AdminStore);
  private readonly svc = inject(GuestsService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly short = relationShort;
  protected readonly busy = signal(false);
  protected readonly search = signal('');
  protected readonly emails = new FormControl('', { nonNullable: true });
  private readonly emailsText = toSignal(this.emails.valueChanges, { initialValue: '' });

  protected readonly guests = toSignal(
    toObservable(this.coupleId).pipe(switchMap((id) => (id ? this.svc.all$(id).pipe(catchError(() => of([] as Guest[]))) : of([] as Guest[])))),
    { initialValue: undefined },
  );
  private readonly byStatus = (s: GuestStatus) =>
    computed(() => (this.guests() ?? []).filter((g) => g.status === s).sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email)));
  protected readonly requests = this.byStatus('requested');
  protected readonly approved = this.byStatus('approved');
  protected readonly declined = this.byStatus('declined');
  protected readonly shownApproved = computed(() => {
    const q = this.search().trim().toLowerCase();
    return q ? this.approved().filter((g) => g.email.includes(q) || g.name.toLowerCase().includes(q)) : this.approved();
  });

  private readonly myPolls = computed(() => (this.store.polls() ?? []).filter((p) => p.coupleId === this.coupleId()));
  protected readonly invitePolls = computed(() => this.myPolls().filter((p) => p.access === 'guests'));
  protected pollTitle(id: string | null): string {
    return (id && this.myPolls().find((p) => p.id === id)?.title) || '';
  }

  /** Google voters on the family's polls who aren't on the list yet (recorded votes have no email). */
  private readonly votes = toSignal(this.store.allVotes$().pipe(catchError(() => of([]))), { initialValue: [] });
  protected readonly pastVoters = computed(() => {
    const listed = new Set((this.guests() ?? []).map((g) => g.email));
    const mine = new Set(this.myPolls().map((p) => p.id));
    const out = new Map<string, { email: string; name: string; relation: Guest['relation'] }>();
    for (const v of this.votes()) {
      const k = guestKey(v.email ?? '');
      if (!k || v.source === 'proxy' || !mine.has(v.pollId) || listed.has(k) || out.has(k)) continue;
      out.set(k, { email: k, name: v.displayName ?? '', relation: v.relation ?? null });
    }
    return [...out.values()];
  });

  protected readonly parsed = computed(() => {
    const parts = this.emailsText()
      .split(/[\s,;]+/)
      .map((x) => x.trim())
      .filter(Boolean);
    const ok = [...new Set(parts.filter((x) => EMAIL_PATTERN.test(x)).map(guestKey))];
    return { ok, bad: parts.filter((x) => !EMAIL_PATTERN.test(x)) };
  });

  constructor() {
    inject(BreadcrumbService).set(this.ws.isAdmin ? [{ label: 'Couples', link: '/admin/couples' }, { label: 'Guest list' }] : [{ label: 'Guest list' }]);
  }

  protected async addTyped(): Promise<void> {
    const { ok, bad } = this.parsed();
    if (!ok.length || bad.length) return;
    if (ok.length > MAX_ADD) {
      this.toast.info(`Please add up to ${MAX_ADD} at a time.`);
      return;
    }
    if (await this.add(ok.map((email) => ({ email })))) this.emails.reset('');
  }

  protected async addPastVoters(): Promise<void> {
    const list = this.pastVoters().slice(0, MAX_ADD);
    const yes = await this.confirm.confirm({
      title: `Add ${list.length} ${list.length === 1 ? 'person' : 'people'}?`,
      message: 'Everyone who voted on your polls with a Google account, with the name and relation they gave.',
      confirmText: 'Add them',
      icon: 'group_add',
    });
    if (yes) await this.add(list);
  }

  private async add(entries: { email: string; name?: string; relation?: Guest['relation'] }[]): Promise<boolean> {
    this.busy.set(true);
    try {
      const added = await this.svc.addApproved(this.coupleId(), entries);
      const again = entries.length - added;
      this.toast.success(`Added ${added} ${added === 1 ? 'person' : 'people'}` + (again ? ` · ${again} already on the list (now allowed to vote)` : ''));
      return true;
    } catch (err) {
      this.toast.error(err);
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  protected async set(g: Guest, status: GuestStatus): Promise<void> {
    this.busy.set(true);
    try {
      await this.svc.setStatus(this.coupleId(), g, status);
      this.toast.success(status === 'approved' ? `${g.name || g.email} can vote now` : 'Request declined');
    } catch (err) {
      this.toast.error(err);
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(g: Guest): Promise<void> {
    const yes = await this.confirm.confirm({
      title: `Remove ${g.name || g.email}?`,
      message: 'They can no longer vote, suggest or guess on your invite-only polls. A vote they already cast stays.',
      confirmText: 'Remove',
      danger: true,
    });
    if (!yes) return;
    this.busy.set(true);
    try {
      await this.svc.remove(this.coupleId(), g);
      this.toast.success('Removed from the guest list');
    } catch (err) {
      this.toast.error(err);
    } finally {
      this.busy.set(false);
    }
  }
}
