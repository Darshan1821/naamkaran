import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    // Public pages share a slim header (brand, theme, account menu).
    path: '',
    loadComponent: () => import('./features/public/public-shell').then((m) => m.PublicShell),
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Naamkaran — family baby-name polls',
        loadComponent: () => import('./features/landing/landing').then((m) => m.Landing),
      },
      {
        path: 'p/:pollId',
        loadChildren: () => import('./features/poller/poller.routes').then((m) => m.POLLER_ROUTES),
      },
      {
        path: 'how-to',
        title: 'How-to videos · Naamkaran',
        loadComponent: () => import('./features/how-to/how-to-page').then((m) => m.HowToPage),
      },
      {
        path: 'privacy',
        title: 'Privacy policy · Naamkaran',
        loadComponent: () => import('./features/legal/privacy-page').then((m) => m.PrivacyPage),
      },
      {
        path: 'terms',
        title: 'Terms of use · Naamkaran',
        loadComponent: () => import('./features/legal/terms-page').then((m) => m.TermsPage),
      },
      {
        path: 'about',
        title: 'About · Naamkaran',
        loadComponent: () => import('./features/about/about-page').then((m) => m.AboutPage),
      },
      {
        path: 'me',
        loadChildren: () => import('./features/me/me.routes').then((m) => m.ME_ROUTES),
      },
    ],
  },
  {
    path: 'admin',
    loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
  },
  {
    path: 'family',
    loadChildren: () => import('./features/family/family.routes').then((m) => m.FAMILY_ROUTES),
  },
  {
    path: '**',
    title: 'Page not found · Naamkaran',
    loadComponent: () => import('./features/not-found/not-found').then((m) => m.NotFound),
  },
];
