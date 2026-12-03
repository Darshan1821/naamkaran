import { Injectable, signal } from '@angular/core';

export interface Crumb {
  label: string;
  link?: string;
}

/** Admin pages publish their breadcrumb trail here; the shell's top bar renders it. */
@Injectable({ providedIn: 'root' })
export class BreadcrumbService {
  readonly crumbs = signal<Crumb[]>([]);

  set(crumbs: Crumb[]): void {
    this.crumbs.set(crumbs);
  }
}
