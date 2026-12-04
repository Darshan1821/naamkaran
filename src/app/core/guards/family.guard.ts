import { inject } from '@angular/core';
import { CanActivateFn, ResolveFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { FamilyService } from '../services/family.service';
import { PollsService } from '../services/polls.service';
import { ToastService } from '../services/toast.service';

/**
 * The couple the signed-in Google account manages, or null.
 * Call it synchronously at the top of a guard/resolver: it injects before its first `await`, and the
 * injection context is gone after any `await` in the caller.
 */
function myCoupleId(): Promise<string | null> {
  return coupleIdFor(inject(AuthService), inject(FamilyService));
}

async function coupleIdFor(auth: AuthService, family: FamilyService): Promise<string | null> {
  const user = await auth.waitForUser();
  if (!user || !auth.isGoogleUser()) return null;
  try {
    return (await family.getOwner(user.uid))?.coupleId ?? null;
  } catch (err) {
    console.warn('Could not read the family profile', err);
    return null;
  }
}

/** /family/** portal: Google account that owns a couple. */
export const familyGuard: CanActivateFn = async () => {
  const router = inject(Router);
  const auth = inject(AuthService);
  const coupleId = myCoupleId();
  const user = await auth.waitForUser();
  if (!user || !auth.isGoogleUser()) return router.createUrlTree(['/family']);
  return (await coupleId) ? true : router.createUrlTree(['/family/register']);
};

/** /family/register: signed in with Google and not registered yet. */
export const familyRegisterGuard: CanActivateFn = async () => {
  const router = inject(Router);
  const auth = inject(AuthService);
  const coupleId = myCoupleId();
  const user = await auth.waitForUser();
  if (!user || !auth.isGoogleUser()) return router.createUrlTree(['/family']);
  return (await coupleId) ? router.createUrlTree(['/family/overview']) : true;
};

/** /family landing: send registered couples straight to their portal. */
export const familyLandingGuard: CanActivateFn = async () => {
  const router = inject(Router);
  return (await myCoupleId()) ? router.createUrlTree(['/family/overview']) : true;
};

/** Provides `coupleId` to the portal (Workspace and component inputs). Never taken from the URL. */
export const coupleIdResolver: ResolveFn<string> = async () => (await myCoupleId()) ?? '';

/**
 * /family/polls/:pollId: only this couple's polls are managed here. Anyone else's poll opens as a
 * guest on the public page — they're a poller there, not a handler.
 */
export const familyPollGuard: CanActivateFn = async (route) => {
  const router = inject(Router);
  const polls = inject(PollsService);
  const toast = inject(ToastService);
  const coupleId$ = myCoupleId();
  const pollId = route.paramMap.get('pollId') ?? '';
  const coupleId = await coupleId$;
  let pollCoupleId: string | null = null;
  try {
    pollCoupleId = (await polls.getPoll(pollId))?.coupleId ?? null;
  } catch {
    pollCoupleId = null;
  }
  if (pollCoupleId === null) return true; // the page shows "Poll not found"
  if (coupleId && pollCoupleId === coupleId) return true;
  toast.info('You’re viewing this poll as a guest.');
  return router.createUrlTree(['/p', pollId]);
};
