import { Routes } from '@angular/router';
import { MeLayout } from './me-layout';

export const ME_ROUTES: Routes = [
  {
    path: '',
    component: MeLayout,
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Profile & settings · Naamkaran',
        loadComponent: () => import('./profile-page').then((m) => m.ProfilePage),
      },
      {
        path: 'votes',
        title: 'My votes · Naamkaran',
        loadComponent: () => import('./my-votes-page').then((m) => m.MyVotesPage),
      },
      {
        path: 'suggestions',
        title: 'My suggestions · Naamkaran',
        loadComponent: () => import('./my-suggestions-page').then((m) => m.MySuggestionsPage),
      },
    ],
  },
];
