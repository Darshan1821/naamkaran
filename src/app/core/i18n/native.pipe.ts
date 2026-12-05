import { inject, Pipe, PipeTransform } from '@angular/core';
import { I18n } from './i18n.service';
import { NameGender, nativeSpelling, OwnSpelling, Script } from './native-script';

const SCRIPTS: Record<string, Script | undefined> = { hi: 'deva', gu: 'gujr' };

/**
 * `{{ n.name | native: n.gender : n }}`: the name in the guest's script (Hindi → Devanagari,
 * Gujarati → Gujarati), or '' in English. Uses the parents' own spelling when saved.
 */
@Pipe({ name: 'native', pure: false })
export class NativePipe implements PipeTransform {
  private readonly i18n = inject(I18n);
  private last = { key: '', value: '' };

  transform(name: string | null | undefined, gender: NameGender = 'unisex', own?: OwnSpelling | null): string {
    const script = SCRIPTS[this.i18n.active()];
    if (!name || !script) return '';
    const key = `${script}|${gender}|${name}|${own?.deva ?? ''}|${own?.gujr ?? ''}`;
    if (key !== this.last.key) this.last = { key, value: nativeSpelling(name, script, gender, own) };
    return this.last.value;
  }
}
