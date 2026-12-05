import { Routes } from '@angular/router';
import { adminGuard, adminLoginRedirectGuard } from '../../core/guards/admin.guard';
import { managementProviders } from './management-providers';

/**
 * Admin feature routes (lazy). Charts, date adapters and tables live only in this chunk,
 * so pollers never download them.
 */
export const ADMIN_ROUTES: Routes = [
  {
    path: 'login',
    title: 'Admin login · Naamkaran',
    canActivate: [adminLoginRedirectGuard],
    loadComponent: () => import('./login/login').then((m) => m.Login),
  },
  {
    path: '',
    canActivate: [adminGuard],
    providers: managementProviders(),
    loadComponent: () => import('./shell/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        title: 'Dashboard · Naamkaran admin',
        loadComponent: () => import('./dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'approvals',
        title: 'Approvals · Naamkaran admin',
        loadComponent: () => import('./approvals/approvals-page').then((m) => m.ApprovalsPage),
      },
      {
        path: 'couples',
        title: 'Couples · Naamkaran admin',
        loadComponent: () => import('./couples/couples-list').then((m) => m.CouplesList),
      },
      {
        path: 'couples/:coupleId',
        title: 'Couple · Naamkaran admin',
        loadComponent: () => import('./couples/couple-detail').then((m) => m.CoupleDetail),
      },
      {
        path: 'couples/:coupleId/settings',
        title: 'Family settings · Naamkaran admin',
        loadComponent: () => import('../family/settings-page').then((m) => m.SettingsPage),
      },
      {
        path: 'couples/:coupleId/guests',
        title: 'Guest list · Naamkaran admin',
        loadComponent: () => import('../family/guests-page').then((m) => m.GuestsPage),
      },
      {
        path: 'couples/:coupleId/babies/:babyId',
        title: 'Baby · Naamkaran admin',
        loadComponent: () => import('./babies/baby-detail').then((m) => m.BabyDetail),
      },
      {
        path: 'polls',
        title: 'Polls · Naamkaran admin',
        loadComponent: () => import('./polls/polls-list').then((m) => m.PollsList),
      },
      {
        path: 'polls/:pollId',
        title: 'Poll · Naamkaran admin',
        loadComponent: () => import('./polls/poll-detail').then((m) => m.PollDetail),
      },
      {
        path: 'suggestions',
        title: 'Suggestions · Naamkaran admin',
        loadComponent: () => import('./suggestions/suggestions-page').then((m) => m.SuggestionsPage),
      },
      {
        path: 'feedback',
        title: 'Feedback · Naamkaran admin',
        loadComponent: () => import('./feedback/feedback-page').then((m) => m.FeedbackPage),
      },
    ],
  },
];
