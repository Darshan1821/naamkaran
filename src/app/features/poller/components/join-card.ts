import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { TPipe } from '../../../core/i18n/t.pipe';
import { Relation, RELATION_LABELS, RELATIONS } from '../../../core/models/relation.model';
import { GuestsService } from '../../../core/services/guests.service';
import { PrefsSync } from '../../../core/services/prefs-sync.service';
import { ToastService } from '../../../core/services/toast.service';
import { PollerContext } from '../poller-context';

/**
 * Invite-only poll, signed in but not on the family's guest list: ask to join, then wait.
 * The page updates by itself once the family approves (live listener on the guest's own entry).
 */
@Component({
  selector: 'app-join-card',
  imports: [TPipe, ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="nk-card join" aria-labelledby="join-h" animate.enter="enter-up">
      @switch (entry()?.status) {
        @case ('requested') {
          <mat-icon class="join-icon icon-filled" aria-hidden="true">hourglass_top</mat-icon>
          <h2 id="join-h">{{ 'Request sent' | t }}</h2>
          <p class="muted">{{ "{family} will see your request. You can vote as soon as they say yes; this page updates by itself." | t: { family: ctx.coupleName() } }}</p>
        }
        @case ('declined') {
          <mat-icon class="join-icon" aria-hidden="true">block</mat-icon>
          <h2 id="join-h">{{ 'This poll is for invited family' | t }}</h2>
          <p class="muted">{{ "The parents haven't added you to this poll. If you think that's a mistake, please ask them directly." | t }}</p>
        }
        @default {
          <mat-icon class="join-icon icon-filled" aria-hidden="true">lock_person</mat-icon>
          <h2 id="join-h">{{ 'This poll is for invited family' | t }}</h2>
          <p class="muted">{{ '{family} chose who can vote. Ask to join and they can let you in.' | t: { family: ctx.coupleName() } }}</p>
          <div class="join-fields">
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>{{ 'Your name' | t }}</mat-label>
              <input matInput [formControl]="name" maxlength="60" autocomplete="name" />
              <mat-hint>{{ 'e.g. “Nani (Asha)”' | t }}</mat-hint>
            </mat-form-field>
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>{{ "You are the baby's… (optional)" | t }}</mat-label>
              <mat-select [formControl]="relation">
                <mat-option [value]="null">{{ 'Prefer not to say' | t }}</mat-option>
                @for (r of relations; track r) {
                  <mat-option [value]="r">{{ labels[r] | t }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          </div>
          <button mat-flat-button type="button" (click)="ask()" [disabled]="busy() || name.invalid">
            @if (busy()) { <mat-spinner diameter="18" /> } @else { <mat-icon>how_to_reg</mat-icon> }
            {{ 'Ask to join' | t }}
          </button>
          <p class="muted small">{{ 'The parents see your name, relation and email.' | t }}</p>
        }
      }
      <p class="small join-note">{{ 'You can still look at the names and, later, the reveal.' | t }}</p>
    </section>
  `,
  styles: `
    .join {
      text-align: center;
      display: grid;
      justify-items: center;
      gap: 8px;
    }
    .join-icon {
      font-size: 40px;
      width: 40px;
      height: 40px;
      color: var(--nk-gold-ink);
    }
    h2 {
      margin: 0;
    }
    .join-fields {
      display: grid;
      gap: 12px;
      width: min(100%, 420px);
      text-align: start;
    }
    .join-note {
      margin: 4px 0 0;
      color: var(--nk-ink-soft);
    }
  `,
})
export class JoinCard {
  protected readonly ctx = inject(PollerContext);
  private readonly guests = inject(GuestsService);
  private readonly prefs = inject(PrefsSync);
  private readonly toast = inject(ToastService);

  protected readonly entry = computed(() => this.ctx.guestEntry());
  protected readonly relations = RELATIONS;
  protected readonly labels = RELATION_LABELS;
  protected readonly name = new FormControl(this.prefs.identity()?.displayName || this.ctx.voter()?.displayName || '', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(60)],
  });
  protected readonly relation = new FormControl<Relation | null>(this.prefs.identity()?.relation ?? null);
  protected readonly busy = signal(false);

  protected async ask(): Promise<void> {
    const p = this.ctx.poll();
    const u = this.ctx.voter();
    if (!p || !u?.email || this.name.invalid) return;
    this.busy.set(true);
    try {
      await this.guests.request(p.coupleId, p.id, u.uid, u.email, this.name.value, this.relation.value);
      this.toast.success('Request sent');
    } catch (err) {
      this.toast.error(err);
    } finally {
      this.busy.set(false);
    }
  }
}
