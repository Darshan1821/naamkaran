import { ChangeDetectionStrategy, Component, computed, inject, Injector, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router, RouterLink } from '@angular/router';
import { ACCENT_COLORS, APPROVAL_LABELS, Couple } from '../../../core/models/couple.model';
import { BreadcrumbService } from '../../../core/services/breadcrumb.service';
import { formatDate } from '../../../core/utils/date-utils';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';
import { InitialsPipe } from '../../../shared/pipes/initials.pipe';
import { AdminStore } from '../admin-store';
import { CoupleActions } from './couple-actions';

type SortKey = 'newest' | 'oldest' | 'name' | 'babies';
const VIEW_KEY = 'naamkaran-couples-view';

@Component({
  selector: 'app-couples-list',
  imports: [
    PageHeader,
    EmptyState,
    Skeleton,
    InitialsPipe,
    RouterLink,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatMenuModule,
    MatPaginatorModule,
    MatSelectModule,
    MatTableModule,
    MatTooltipModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './couples-list.html',
  styleUrl: './couples-list.scss',
})
export class CouplesList {
  protected readonly store = inject(AdminStore);
  private readonly actions = inject(CoupleActions);
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);

  protected readonly colors = ACCENT_COLORS;
  protected readonly approvalLabels = APPROVAL_LABELS;
  protected readonly formatDate = formatDate;
  protected readonly columns = ['avatar', 'names', 'city', 'babies', 'created', 'actions'];

  protected readonly view = signal<'cards' | 'table'>(this.savedView());
  protected readonly search = signal('');
  protected readonly sort = signal<SortKey>('newest');
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(12);

  protected readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    const list = (this.store.couples() ?? []).filter(
      (c) =>
        !q ||
        [c.partner1Name, c.partner2Name, c.familyName, c.city].some((v) => (v ?? '').toLowerCase().includes(q)),
    );
    const time = (c: Couple): number => c.createdAt?.getTime() ?? Date.now();
    switch (this.sort()) {
      case 'oldest':
        return list.sort((a, b) => time(a) - time(b));
      case 'name':
        return list.sort((a, b) => a.partner1Name.localeCompare(b.partner1Name));
      case 'babies':
        return list.sort((a, b) => b.babyCount - a.babyCount);
      default:
        return list.sort((a, b) => time(b) - time(a));
    }
  });

  protected readonly page = computed(() => {
    const start = this.pageIndex() * this.pageSize();
    return this.filtered().slice(start, start + this.pageSize());
  });

  constructor() {
    inject(BreadcrumbService).set([{ label: 'Couples' }]);
  }

  protected accentOf(c: Couple): { bg: string; fg: string } {
    return ACCENT_COLORS[c.coverColor];
  }

  protected approvalLabel(c: Couple): string {
    return APPROVAL_LABELS[c.approvalStatus];
  }

  protected setView(v: 'cards' | 'table'): void {
    this.view.set(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* ignore */
    }
  }

  protected onSearch(v: string): void {
    this.search.set(v);
    this.pageIndex.set(0);
  }

  protected onPage(e: PageEvent): void {
    this.pageIndex.set(e.pageIndex);
    this.pageSize.set(e.pageSize);
  }

  protected async add(): Promise<void> {
    const id = await this.actions.edit(this.injector, null);
    if (id) await this.router.navigate(['/admin/couples', id]);
  }

  protected edit(c: Couple): void {
    void this.actions.edit(this.injector, c);
  }

  protected remove(c: Couple): void {
    void this.actions.delete(c);
  }

  private savedView(): 'cards' | 'table' {
    try {
      return localStorage.getItem(VIEW_KEY) === 'table' ? 'table' : 'cards';
    } catch {
      return 'cards';
    }
  }
}
