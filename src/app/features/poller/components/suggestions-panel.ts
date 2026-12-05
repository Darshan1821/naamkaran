import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TPipe } from '../../../core/i18n/t.pipe';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { ToastService } from '../../../core/services/toast.service';
import { SuggestDialog, SuggestDialogData } from '../suggest-dialog/suggest-dialog';
import { PollerContext } from '../poller-context';

const STATUS_TEXT = { pending: 'Waiting for review', approved: 'Added to the ballot', rejected: 'Not added' } as const;

/** "Suggest a name" button + the poller's own suggestions and their status. */
@Component({
  selector: 'app-suggestions-panel',
  imports: [TPipe, MatButtonModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (ctx.canSuggest() || ctx.mySuggestions().length) {
      <section class="sp nk-card">
        <div class="row">
          <div class="spacer">
            <h3>{{ 'Know a lovely name?' | t }}</h3>
            <p class="muted small sub">{{ 'Suggest it to the parents — you can do this before or after voting.' | t }}</p>
          </div>
          @if (ctx.canSuggest() && ctx.voter()) {
            <button mat-stroked-button (click)="open()" [disabled]="remaining() <= 0">
              <mat-icon>lightbulb</mat-icon> {{ 'Suggest a name' | t }}
            </button>
          }
        </div>
        @if (ctx.canSuggest() && !ctx.voter()) {
          <p class="muted small">{{ 'Sign in with Google above to suggest a name.' | t }}</p>
        }
        @if (ctx.mySuggestions().length) {
          <h4 class="mine-h">{{ 'Your suggestions' | t }}</h4>
          <ul class="mine">
            @for (s of ctx.mySuggestions(); track s.id) {
              <li animate.enter="enter-fade">
                <span class="name-display">{{ s.name }}</span>
                <span class="tag" [class.tag-match]="s.status === 'approved'" [class.tag-nomatch]="s.status === 'rejected'">
                  {{ statusText[s.status] | t }}
                </span>
              </li>
            }
          </ul>
          @if (remaining() <= 0) {
            <p class="muted small">{{ "You've used all {n} suggestions. Thank you!" | t: { n: ctx.poll()?.maxSuggestionsPerUser ?? 0 } }}</p>
          }
        }
      </section>
    }
  `,
  styles: `
    h3 {
      margin: 0;
    }
    .sub {
      margin: 2px 0 0;
    }
    .mine-h {
      margin: 16px 0 8px;
      font-size: 0.85rem;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--nk-ink-soft);
    }
    .mine {
      list-style: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .mine li {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 1.1rem;
    }
  `,
})
export class SuggestionsPanel {
  protected readonly ctx = inject(PollerContext);
  private readonly dialog = inject(MatDialog);
  private readonly toast = inject(ToastService);
  protected readonly statusText = STATUS_TEXT;

  protected readonly remaining = computed(
    () => (this.ctx.poll()?.maxSuggestionsPerUser ?? 0) - this.ctx.mySuggestions().length,
  );

  protected open(): void {
    const poll = this.ctx.poll();
    const user = this.ctx.voter();
    if (!poll || !user) return;
    const existingKeys = [
      ...(this.ctx.allNames() ?? []).map((n) => n.nameLower),
      ...this.ctx.mySuggestions()
        .filter((s) => s.status !== 'rejected')
        .map((s) => s.nameLower),
    ];
    const data: SuggestDialogData = {
      pollId: poll.id,
      user,
      existingKeys,
      syllables: poll.syllables,
      remaining: this.remaining(),
      requireMeaning: poll.requireMeaning,
    };
    this.dialog
      .open<SuggestDialog, SuggestDialogData, boolean>(SuggestDialog, { data, width: '480px', maxWidth: '94vw' })
      .afterClosed()
      .subscribe((ok) => {
        if (ok) this.toast.success('Thanks! The parents will review your suggestion.');
      });
  }
}
