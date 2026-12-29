import { useLayoutEffect, type CSSProperties, type RefObject } from 'react';

/**
 * Reveals `[data-reveal]` elements once, as they enter the viewport. Order within a group is
 * set by `--d` in the markup. The hidden state is applied here, not in the markup, so the
 * page is fully readable when motion is reduced or IntersectionObserver is missing.
 */
export function useReveal(root: RefObject<HTMLElement | null>) {
  // Before the first paint, so nothing is seen and then taken away.
  useLayoutEffect(() => {
    const node = root.current;
    if (!node || !('IntersectionObserver' in window)) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduced.matches) return;

    const targets = Array.from(node.querySelectorAll<HTMLElement>('[data-reveal]'));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-in');
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.08 },
    );
    node.classList.add('reveals');
    targets.forEach((el) => observer.observe(el));

    const stop = () => {
      observer.disconnect();
      node.classList.remove('reveals');
    };
    reduced.addEventListener('change', stop);
    return () => {
      reduced.removeEventListener('change', stop);
      stop();
    };
  }, [root]);
}

/** Position in a staggered group. */
export function step(n: number): CSSProperties {
  return { '--d': n } as CSSProperties;
}
