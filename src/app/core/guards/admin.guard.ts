import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/** Allows /admin/** only for signed-in users that have an admins/{uid} document. */
export const adminGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const user = await auth.waitForUser();
  if (user && (await auth.isAdmin(user.uid))) return true;
  return router.createUrlTree(['/admin/login'], {
    queryParams: { returnUrl: state.url, ...(user ? { denied: 1 } : {}) },
  });
};

/** Sends an already signed-in admin straight to the dashboard. */
export const adminLoginRedirectGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const user = await auth.waitForUser();
  if (user && (await auth.isAdmin(user.uid))) return router.createUrlTree(['/admin/dashboard']);
  return true;
};
