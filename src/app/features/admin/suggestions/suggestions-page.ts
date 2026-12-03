import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { BreadcrumbService } from '../../../core/services/breadcrumb.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { SuggestionsTable } from './suggestions-table';

@Component({
  selector: 'app-suggestions-page',
  imports: [PageHeader, SuggestionsTable],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <app-page-header title="Suggestions" subtitle="Names suggested by family, across all polls" eyebrow="Moderation" />
      <app-suggestions-table />
    </div>
  `,
})
export class SuggestionsPage {
  constructor() {
    inject(BreadcrumbService).set([{ label: 'Suggestions' }]);
  }
}
