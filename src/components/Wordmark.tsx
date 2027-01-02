import { BRAND } from '../config/brand';

/** A 36 degree piece of the ring, from twelve o'clock. */
const TENTH = 'M32 1.5A30.5 30.5 0 0 1 49.93 7.32L41.99 18.25A17 17 0 0 0 32 15Z';

/** The ring is an hour. The red part is a tenth of it: six minutes, the smallest amount a lawyer bills. */
export function Mark({ size = 24, tone = 'dark' }: { size?: number; tone?: 'dark' | 'light' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="23" fill="none" stroke={tone === 'dark' ? '#0f2440' : '#ffffff'} strokeWidth="13" />
      <path d={TENTH} fill={tone === 'dark' ? '#bb2518' : '#ff7a6b'} stroke={tone === 'dark' ? '#ffffff' : '#0f2440'} strokeWidth="2.5" />
    </svg>
  );
}

export function Wordmark({ href, tone = 'dark' }: { href: string; tone?: 'dark' | 'light' }) {
  return (
    <a className="wordmark" href={href} style={tone === 'light' ? { color: '#fff' } : undefined}>
      <Mark tone={tone} />
      {BRAND.name} <span>{BRAND.place}</span>
    </a>
  );
}
