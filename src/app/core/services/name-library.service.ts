import { Injectable } from '@angular/core';
import { LibraryName } from '../models/family.model';

interface LibraryFile {
  names: [string, 'b' | 'g' | 'u', string, string][];
}

const GENDERS = { b: 'boy', g: 'girl', u: 'unisex' } as const;

/**
 * Static name library (public/data/names.json), fetched once on first use. It's a plain hosted
 * file, so it costs no Firestore reads and works on the Spark plan.
 */
@Injectable({ providedIn: 'root' })
export class NameLibraryService {
  private cache: Promise<LibraryName[]> | null = null;

  load(): Promise<LibraryName[]> {
    this.cache ??= fetch('/data/names.json')
      .then((res) => {
        if (!res.ok) throw new Error(`Name library HTTP ${res.status}`);
        return res.json() as Promise<LibraryFile>;
      })
      .then((file) => file.names.map(([name, g, meaning, origin]) => ({ name, gender: GENDERS[g], meaning, origin })))
      .catch((err: unknown) => {
        this.cache = null;
        throw err;
      });
    return this.cache;
  }
}
