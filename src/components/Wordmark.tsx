import { BRAND } from '../config/brand';

/** Ten ticks, one marked: a tenth of an hour, the unit LAO dockets are kept in. */
export function TenthMark({ size = 26, tone = 'dark' }: { size?: number; tone?: 'dark' | 'light' }) {
  const line = tone === 'dark' ? '#14253f' : '#ffffff';
  const mark = tone === 'dark' ? '#8a5710' : '#e0b56c';
  return (
    <svg width={size} height={size * 0.62} viewBox="0 0 42 26" aria-hidden="true">
      <path d="M1 24.5h40" stroke={line} strokeWidth="2" />
      {Array.from({ length: 11 }, (_, i) => {
        const x = 1 + i * 4;
        const tall = i === 0 || i === 10;
        return i === 1 ? null : (
          <path key={i} d={`M${x} 24V${tall ? 6 : i === 5 ? 11 : 16}`} stroke={line} strokeWidth="1.6" />
        );
      })}
      <path d="M5 24V2" stroke={mark} strokeWidth="2.6" />
    </svg>
  );
}

export function Wordmark({ href, tone = 'dark' }: { href: string; tone?: 'dark' | 'light' }) {
  return (
    <a className="wordmark" href={href} style={tone === 'light' ? { color: '#fff' } : undefined}>
      <TenthMark tone={tone} />
      {BRAND.name}
    </a>
  );
}
