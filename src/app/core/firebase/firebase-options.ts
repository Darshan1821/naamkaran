import { InjectionToken } from '@angular/core';
import { AppEnvironment } from '../../../environments/environment.model';

/**
 * Firebase config + emulator flag, provided in app.config.ts.
 * This file intentionally imports nothing from the Firebase SDK, so the SDK stays out of the
 * initial bundle and is only downloaded by the lazy feature chunks that need it.
 */
export const APP_ENV = new InjectionToken<AppEnvironment>('APP_ENV');
