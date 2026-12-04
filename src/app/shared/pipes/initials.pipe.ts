import { Pipe, PipeTransform } from '@angular/core';

/** First letter of a word, skipping brackets/quotes/punctuation (“Nani (Asha)” → N, A). */
const firstLetter = (w: string | undefined): string => w?.match(/[\p{L}\p{N}]/u)?.[0] ?? '';

@Pipe({ name: 'initials' })
export class InitialsPipe implements PipeTransform {
  transform(...names: (string | null | undefined)[]): string {
    const parts = names.filter((n): n is string => !!n?.trim());
    if (parts.length >= 2) return (firstLetter(parts[0]) + firstLetter(parts[1])).toUpperCase() || '?';
    const words = (parts[0] ?? '').split(/\s+/).filter((w) => firstLetter(w));
    return (firstLetter(words[0]) + firstLetter(words[1])).toUpperCase() || '?';
  }
}
