import { Routes } from '@angular/router';
import { PollerContext } from './poller-context';

export const POLLER_ROUTES: Routes = [
  {
    path: '',
    providers: [PollerContext],
    children: [
      {
        path: '',
        title: 'Help choose a name · Naamkaran',
        loadComponent: () => import('./poll-page/poll-page').then((m) => m.PollPage),
      },
      {
        path: 'thank-you',
        title: 'Thank you for voting · Naamkaran',
        loadComponent: () => import('./thank-you/thank-you').then((m) => m.ThankYou),
      },
      {
        path: 'results',
        title: 'Live results · Naamkaran',
        loadComponent: () => import('./results/results-page').then((m) => m.ResultsPage),
      },
      {
        path: 'reveal',
        title: '🎉 Meet our little one! · Naamkaran',
        loadComponent: () => import('./reveal/reveal-page').then((m) => m.RevealPage),
      },
    ],
  },
];
