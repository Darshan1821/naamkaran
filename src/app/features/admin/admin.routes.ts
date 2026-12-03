import { Routes } from '@angular/router';
import { MAT_DATE_LOCALE, provideNativeDateAdapter } from '@angular/material/core';
import { provideCharts } from 'ng2-charts';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  DoughnutController,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { adminGuard, adminLoginRedirectGuard } from '../../core/guards/admin.guard';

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
    providers: [
      provideNativeDateAdapter(),
      { provide: MAT_DATE_LOCALE, useValue: 'en-IN' },
      // Register only the Chart.js pieces we use (tree-shaking).
      provideCharts({
        registerables: [
          BarController,
          BarElement,
          LineController,
          LineElement,
          PointElement,
          DoughnutController,
          ArcElement,
          CategoryScale,
          LinearScale,
          Tooltip,
          Legend,
          Filler,
        ],
      }),
    ],
    loadComponent: () => import('./shell/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        title: 'Dashboard · Naamkaran admin',
        loadComponent: () => import('./dashboard/dashboard').then((m) => m.Dashboard),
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
    ],
  },
];
