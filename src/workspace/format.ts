import type { ClockTime } from '../domain/types';

export function formatTime(time: ClockTime | null): string {
  if (!time) return '';
  const [h, m] = time.split(':').map(Number);
  return `${h! % 12 || 12}:${String(m).padStart(2, '0')} ${h! < 12 ? 'a.m.' : 'p.m.'}`;
}

export function formatAmount(amount: number | null): string {
  return amount === null ? '' : amount.toLocaleString('en-CA', { style: 'currency', currency: 'CAD' });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count.toLocaleString('en-CA')} ${count === 1 ? one : many}`;
}
