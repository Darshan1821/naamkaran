import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { BreadcrumbService } from '../../../core/services/breadcrumb.service';
import { ThemeService } from '../../../core/services/theme.service';
import { InitialsPipe } from '../../../shared/pipes/initials.pipe';
import { BellTask, NotificationBell } from '../../../shared/components/notification-bell/notification-bell';
import { FamilyStatusBanner } from '../../family/status-banner';
import { AdminStore } from '../admin-store';
import { Workspace } from '../workspace';

@Component({
  selector: 'app-admin-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatToolbarModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
    MatDividerModule,
    MatTooltipModule,
    InitialsPipe,
    NotificationBell,
    FamilyStatusBanner,
  ],
  providers: [Workspace, AdminStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  protected readonly store = inject(AdminStore);
  protected readonly ws = inject(Workspace);
  protected readonly crumbs = inject(BreadcrumbService).crumbs;
  private readonly router = inject(Router);

  protected readonly isMobile = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 959.98px)')
      .pipe(map((s) => s.matches)),
    { initialValue: false },
  );

  protected readonly homeLink = this.ws.isAdmin ? '/admin/dashboard' : '/family/overview';

  protected readonly nav = computed(() =>
    this.ws.isAdmin
      ? [
          { link: '/admin/dashboard', icon: 'space_dashboard', label: 'Dashboard', badge: 0 },
          { link: '/admin/approvals', icon: 'verified_user', label: 'Approvals', badge: this.store.pendingApprovals().length },
          { link: '/admin/couples', icon: 'family_restroom', label: 'Couples', badge: 0 },
          { link: '/admin/polls', icon: 'how_to_vote', label: 'Polls', badge: 0 },
          { link: '/admin/suggestions', icon: 'lightbulb', label: 'Suggestions', badge: this.store.pendingCount() },
        ]
      : [
          { link: '/family/overview', icon: 'space_dashboard', label: 'Overview', badge: 0 },
          { link: '/family/profile', icon: 'family_restroom', label: 'Our profile', badge: 0 },
          { link: '/family/babies', icon: 'child_care', label: 'Babies', badge: 0 },
          { link: '/family/polls', icon: 'how_to_vote', label: 'Polls', badge: 0 },
          { link: '/family/suggestions', icon: 'lightbulb', label: 'Suggestions', badge: this.store.pendingCount() },
        ],
  );

  protected readonly tasks = computed<BellTask[]>(() => {
    const suggestions: BellTask = {
      icon: 'lightbulb',
      label: 'Suggestions to review',
      count: this.store.pendingCount(),
      link: `${this.ws.base}/suggestions`,
    };
    return this.ws.isAdmin
      ? [
          { icon: 'verified_user', label: 'Couples awaiting approval', count: this.store.pendingApprovals().length, link: '/admin/approvals' },
          suggestions,
        ]
      : [suggestions];
  });

  protected readonly title = computed(() => {
    const c = this.ws.couple();
    return this.ws.isAdmin ? 'Naamkaran' : c ? `${c.partner1Name} & ${c.partner2Name}` : 'Our family';
  });

  protected async logout(): Promise<void> {
    await this.auth.signOut();
    await this.router.navigateByUrl(this.ws.isAdmin ? '/admin/login' : '/family');
  }
}
