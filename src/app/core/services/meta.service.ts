import { inject, Injectable } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

/**
 * Sets the document title and Open Graph tags on the client.
 * Note: WhatsApp/Facebook crawlers don't run JavaScript, so they read the static tags in
 * index.html (which never contain a baby's name). These client-side tags help JS-capable crawlers
 * and browser tabs.
 */
@Injectable({ providedIn: 'root' })
export class MetaService {
  private readonly meta = inject(Meta);
  private readonly title = inject(Title);

  set(opts: { title: string; description?: string }): void {
    this.title.setTitle(opts.title);
    this.meta.updateTag({ property: 'og:title', content: opts.title });
    this.meta.updateTag({ name: 'twitter:title', content: opts.title });
    if (opts.description) {
      this.meta.updateTag({ name: 'description', content: opts.description });
      this.meta.updateTag({ property: 'og:description', content: opts.description });
      this.meta.updateTag({ name: 'twitter:description', content: opts.description });
    }
  }
}
