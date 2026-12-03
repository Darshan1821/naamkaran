import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'initials' })
export class InitialsPipe implements PipeTransform {
  transform(...names: (string | null | undefined)[]): string {
    const parts = names.filter((n): n is string => !!n?.trim());
    if (parts.length >= 2) return (parts[0].trim()[0] + parts[1].trim()[0]).toUpperCase();
    const words = (parts[0] ?? '').trim().split(/\s+/);
    return ((words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')).toUpperCase() || '?';
  }
}
