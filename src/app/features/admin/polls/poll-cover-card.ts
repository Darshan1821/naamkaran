import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { catchError, of, switchMap } from 'rxjs';
import { Poll } from '../../../core/models/poll.model';
import { PollsService } from '../../../core/services/polls.service';
import { ToastService } from '../../../core/services/toast.service';
import { compressImage } from '../../../core/utils/image';
import { ConfirmService } from '../../../shared/components/confirm-dialog/confirm-dialog';

/** Optional cover photo at the top of the poll page (family photo, ultrasound…), stored inline. */
@Component({
  selector: 'app-poll-cover-card',
  imports: [MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="nk-card">
      <h3>Cover photo</h3>
      <p class="muted small">Shown at the top of your poll page. Everyone with the link can see it, so choose a photo you're happy to share.</p>
      @if (cover(); as src) {
        <img class="cover-preview" [src]="src" alt="Current cover photo" />
      } @else if (poll().appearance.hasCover) {
        <div class="cover-preview placeholder"><mat-spinner diameter="24" /></div>
      }
      @if (!readonly()) {
        <div class="row">
          <input #file type="file" accept="image/*" class="visually-hidden" (change)="pick($event)" />
          <button mat-stroked-button type="button" (click)="file.click()" [disabled]="busy()">
            @if (busy()) {
              <mat-spinner diameter="16" strokeWidth="2.5" />
            } @else {
              <mat-icon>add_photo_alternate</mat-icon>
            }
            {{ poll().appearance.hasCover ? 'Change photo' : 'Add a photo' }}
          </button>
          @if (poll().appearance.hasCover) {
            <button mat-button type="button" class="danger-text" (click)="remove()" [disabled]="busy()"><mat-icon>delete</mat-icon> Remove</button>
          }
        </div>
        <p class="muted small">We shrink it on your phone before saving (about 150 KB), so any photo works.</p>
      }
    </section>
  `,
  styles: `
    .cover-preview {
      display: block;
      width: 100%;
      max-width: 420px;
      aspect-ratio: 16 / 9;
      object-fit: cover;
      border-radius: 12px;
      margin: 4px 0 12px;
      background: var(--nk-surface-2);
    }
    .placeholder {
      display: grid;
      place-items: center;
    }
  `,
})
export class PollCoverCard {
  readonly poll = input.required<Poll>();
  readonly readonly = input(false);
  private readonly polls = inject(PollsService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  protected readonly busy = signal(false);

  protected readonly cover = toSignal(
    toObservable(computed(() => (this.poll().appearance.hasCover ? this.poll().id : null))).pipe(
      switchMap((id) => (id ? this.polls.cover$(id).pipe(catchError(() => of(null))) : of(null))),
    ),
    { initialValue: null },
  );

  protected async pick(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.toast.error('Please choose a photo.');
      return;
    }
    this.busy.set(true);
    try {
      const url = await compressImage(file);
      await this.polls.setCover(this.poll().id, url);
      this.toast.success('Cover photo saved');
    } catch (err) {
      this.toast.error(err, 'Couldn’t use this photo. Please try another one.');
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(): Promise<void> {
    const ok = await this.confirm.confirm({ title: 'Remove the cover photo?', message: 'Your poll page goes back to no photo.', confirmText: 'Remove', danger: true });
    if (!ok) return;
    this.busy.set(true);
    try {
      await this.polls.setCover(this.poll().id, null);
      this.toast.success('Cover photo removed');
    } catch (err) {
      this.toast.error(err);
    } finally {
      this.busy.set(false);
    }
  }
}
