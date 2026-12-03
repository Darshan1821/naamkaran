import { Pipe, PipeTransform } from '@angular/core';
import { relativeTime } from '../../core/utils/date-utils';

/** "2m ago". Pure: re-evaluates when the date changes (lists re-render on live updates). */
@Pipe({ name: 'relativeTime' })
export class RelativeTimePipe implements PipeTransform {
  transform(value: Date | null | undefined): string {
    return relativeTime(value);
  }
}
