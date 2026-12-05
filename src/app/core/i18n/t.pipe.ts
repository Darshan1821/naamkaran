import { inject, Pipe, PipeTransform } from '@angular/core';
import { I18n, Params } from './i18n.service';

/**
 * `{{ 'Submit vote' | t }}`, `{{ 'Up to {max} names' | t: { max: 3 } }}`.
 * Impure so a language switch re-renders; the lookup is a single map read.
 */
@Pipe({ name: 't', pure: false })
export class TPipe implements PipeTransform {
  private readonly i18n = inject(I18n);
  transform(key: string, params?: Params): string {
    return this.i18n.t(key, params);
  }
}
