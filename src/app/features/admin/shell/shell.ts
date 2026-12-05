import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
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
import { PrefsService } from '../../../core/services/prefs.service';
import { ThemeService } from '../../../core/services/theme.service';
import { InitialsPipe } from '../../../shared/pipes/initials.pipe';
import { AppFooter } from '../../../shared/components/app-footer/app-footer';
import { openFeedbackDialog } from '../../../shared/components/feedback-dialog/feedback-dialog';
import { FeedbackType } from '../../../core/models/feedback.model';
import { BellTask, NotificationBell } from '../../../shared/components/notification-bell/notification-bell';
import { FamilyAlerts } from '../../family/family-alerts';
import { FamilyAutomation } from '../../family/family-automation';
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
    AppFooter,
  ],
  providers: [Workspace, AdminStore, FamilyAutomation, FamilyAlerts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  private readonly prefs = inject(PrefsService);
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
          { link: '/admin/dashboard', icon: 'space_dashboard', label: 'Dashboard', short: 'Home', badge: 0 },
          { link: '/admin/approvals', icon: 'verified_user', label: 'Approvals', short: 'Approvals', badge: this.store.pendingApprovals().length },
          { link: '/admin/couples', icon: 'family_restroom', label: 'Couples', short: 'Couples', badge: 0 },
          { link: '/admin/polls', icon: 'how_to_vote', label: 'Polls', short: 'Polls', badge: 0 },
          { link: '/admin/suggestions', icon: 'lightbulb', label: 'Suggestions', short: 'Ideas', badge: this.store.pendingCount() },
          { link: '/admin/feedback', icon: 'feedback', label: 'Feedback', short: 'Feedback', badge: this.store.newFeedbackCount() },
        ]
      : [
          { link: '/family/overview', icon: 'space_dashboard', label: 'Overview', short: 'Home', badge: 0 },
          { link: '/family/profile', icon: 'family_restroom', label: 'Our profile', short: 'Profile', badge: 0 },
          { link: '/family/babies', icon: 'child_care', label: 'Babies', short: 'Babies', badge: 0 },
          { link: '/family/polls', icon: 'how_to_vote', label: 'Polls', short: 'Polls', badge: 0 },
          { link: '/family/suggestions', icon: 'lightbulb', label: 'Suggestions', short: 'Ideas', badge: this.store.pendingCount() },
          { link: '/family/guests', icon: 'how_to_reg', label: 'Guest list', short: 'Guests', badge: this.alerts.joinRequests() },
          { link: '/family/settings', icon: 'tune', label: 'Settings', short: 'Settings', badge: 0 },
          { link: '/family/how-to', icon: 'smart_display', label: 'How-to videos', short: 'Videos', badge: 0 },
        ],
  );

  /**
   * Phones keep 5 items: the family's Profile, Guest list and How-to videos are reached from Settings (and the
   * Getting started card), the admin's Feedback from the account menu.
   */
  protected readonly bottomNav = computed(() =>
    this.nav().filter((i) => !(this.ws.isAdmin ? ['/admin/feedback'] : ['/family/profile', '/family/how-to', '/family/guests']).includes(i.link)),
  );

  private readonly alerts = inject(FamilyAlerts);
  protected readonly tasks = computed<BellTask[]>(() =>
    this.ws.isAdmin
      ? [
          { icon: 'verified_user', label: 'Couples awaiting approval', count: this.store.pendingApprovals().length, link: '/admin/approvals' },
          { icon: 'lightbulb', label: 'Suggestions to review', count: this.store.pendingCount(), link: '/admin/suggestions' },
          { icon: 'feedback', label: 'New feedback', count: this.store.newFeedbackCount(), link: '/admin/feedback' },
        ]
      : this.alerts.tasks(),
  );

  /** Phones: the parent crumb (if any) becomes a back button, the last crumb the title. */
  protected readonly backLink = computed(() => {
    const c = this.crumbs();
    for (let i = c.length - 2; i >= 0; i--) {
      const link = c[i].link;
      if (link) return { link, label: c[i].label };
    }
    return null;
  });
  protected readonly pageTitle = computed(() => this.crumbs().at(-1)?.label ?? this.title());

  protected readonly title = computed(() => {
    const c = this.ws.couple();
    return this.ws.isAdmin ? 'Naamkaran' : c ? `${c.partner1Name} & ${c.partner2Name}` : 'Our family';
  });

  constructor() {
    // Family portal: apply the suggestion settings (auto-add / declined names) while it's open.
    inject(FamilyAutomation);
    // Lets global overlays (toasts) sit above the bottom bar on phones.
    effect(() => document.body.classList.toggle('has-bottom-nav', this.isMobile()));
    inject(DestroyRef).onDestroy(() => document.body.classList.remove('has-bottom-nav'));
  }

  /** Through PrefsService, so the choice is saved (and synced to the account) like everywhere else. */
  protected toggleTheme(): void {
    this.prefs.update({ theme: this.theme.mode() === 'dark' ? 'light' : 'dark' });
  }

  private readonly dialog = inject(MatDialog);

  /** Family portal: feedback, ideas and bug reports go to the admin inbox. */
  protected sendFeedback(type: FeedbackType): void {
    openFeedbackDialog(this.dialog, { context: 'family', coupleId: this.ws.coupleId, type });
  }

  protected async logout(): Promise<void> {
    await this.auth.signOut();
    await this.router.navigateByUrl(this.ws.isAdmin ? '/admin/login' : '/family');
  }
}
