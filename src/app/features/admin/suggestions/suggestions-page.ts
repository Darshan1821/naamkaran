import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { BreadcrumbService } from '../../../core/services/breadcrumb.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { Workspace } from '../workspace';
import { SuggestionsTable } from './suggestions-table';

@Component({
  selector: 'app-suggestions-page',
  imports: [PageHeader, SuggestionsTable],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <app-page-header
        title="Suggestions"
        [subtitle]="ws.isAdmin ? 'Names suggested by family, across all polls' : 'Names your family suggested on your polls'"
        eyebrow="Moderation"
      />
      <app-suggestions-table [readonly]="!ws.canModerate()" />
    </div>
  `,
})
export class SuggestionsPage {
  protected readonly ws = inject(Workspace);
  constructor() {
    inject(BreadcrumbService).set([{ label: 'Suggestions' }]);
  }
}
