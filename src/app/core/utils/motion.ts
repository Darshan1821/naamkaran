/** Device setting, or "Reduce motion" chosen in the app (PreferencesService adds html.nk-reduce-motion). */
export function prefersReducedMotion(): boolean {
  if (typeof document !== 'undefined' && document.documentElement.classList.contains('nk-reduce-motion')) return true;
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const CELEBRATION_COLORS = ['#E8A33D', '#F6C56F', '#E9A6A6', '#D97C8A', '#8FB9A8', '#FFF1D6'];

/** Confetti burst (lazy-loads canvas-confetti; no-op with reduced motion). */
export async function celebrate(kind: 'vote' | 'reveal' = 'vote'): Promise<void> {
  if (prefersReducedMotion()) return;
  const { default: confetti } = await import('canvas-confetti');
  const base = { colors: CELEBRATION_COLORS, disableForReducedMotion: true, zIndex: 2000 };
  if (kind === 'vote') {
    confetti({ ...base, particleCount: 120, spread: 80, origin: { y: 0.7 } });
    return;
  }
  confetti({ ...base, particleCount: 160, spread: 100, startVelocity: 45, origin: { y: 0.55 } });
  const end = Date.now() + 1600;
  const frame = (): void => {
    confetti({ ...base, particleCount: 4, angle: 60, spread: 60, origin: { x: 0, y: 0.7 } });
    confetti({ ...base, particleCount: 4, angle: 120, spread: 60, origin: { x: 1, y: 0.7 } });
    if (Date.now() < end) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
