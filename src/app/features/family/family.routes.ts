import { Routes } from '@angular/router';
import {
  coupleIdResolver,
  familyGuard,
  familyLandingGuard,
  familyPollGuard,
  familyRegisterGuard,
} from '../../core/guards/family.guard';
import { managementProviders } from '../admin/management-providers';

/**
 * Couple portal (lazy). Reuses the admin management screens through the Workspace token, which the
 * shell provides from the resolved `coupleId`. Admin-only pages (couples list, approvals) are never
 * referenced here, so they stay out of this chunk.
 */
export const FAMILY_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Start your family’s naming poll · Naamkaran',
    canActivate: [familyLandingGuard],
    loadComponent: () => import('./family-landing').then((m) => m.FamilyLanding),
  },
  {
    path: 'register',
    title: 'Register your family · Naamkaran',
    canActivate: [familyRegisterGuard],
    providers: managementProviders(),
    loadComponent: () => import('./register-page').then((m) => m.RegisterPage),
  },
  {
    path: 'join/:token',
    title: 'Join your family · Naamkaran',
    loadComponent: () => import('./join-page').then((m) => m.JoinPage),
  },
  {
    path: '',
    canActivate: [familyGuard],
    resolve: { coupleId: coupleIdResolver },
    providers: managementProviders(),
    loadComponent: () => import('../admin/shell/shell').then((m) => m.Shell),
    children: [
      {
        path: 'overview',
        title: 'Overview · Naamkaran',
        loadComponent: () => import('../admin/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'profile',
        title: 'Our profile · Naamkaran',
        loadComponent: () => import('./profile-page').then((m) => m.ProfilePage),
      },
      {
        path: 'settings',
        title: 'Settings · Naamkaran',
        loadComponent: () => import('./settings-page').then((m) => m.SettingsPage),
      },
      {
        path: 'guests',
        title: 'Guest list · Naamkaran',
        loadComponent: () => import('./guests-page').then((m) => m.GuestsPage),
      },
      {
        path: 'babies',
        title: 'Babies · Naamkaran',
        loadComponent: () => import('../admin/couples/couple-detail').then((m) => m.CoupleDetail),
      },
      {
        path: 'babies/:babyId',
        title: 'Baby · Naamkaran',
        loadComponent: () => import('../admin/babies/baby-detail').then((m) => m.BabyDetail),
      },
      {
        path: 'polls',
        title: 'Polls · Naamkaran',
        loadComponent: () => import('../admin/polls/polls-list').then((m) => m.PollsList),
      },
      {
        path: 'polls/:pollId',
        title: 'Poll · Naamkaran',
        canActivate: [familyPollGuard],
        loadComponent: () => import('../admin/polls/poll-detail').then((m) => m.PollDetail),
      },
      {
        path: 'how-to',
        title: 'How-to videos · Naamkaran',
        loadComponent: () => import('../how-to/how-to-page').then((m) => m.HowToPage),
      },
      {
        path: 'suggestions',
        title: 'Suggestions · Naamkaran',
        loadComponent: () => import('../admin/suggestions/suggestions-page').then((m) => m.SuggestionsPage),
      },
    ],
  },
];
