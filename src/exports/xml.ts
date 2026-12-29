import { strToU8, zipSync } from 'fflate';

export function esc(text: string): string {
  return (
    text
      // Control characters are not allowed in XML at all.
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
  );
}

export const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

export function zipOffice(parts: Record<string, string>): Uint8Array<ArrayBuffer> {
  const files = Object.fromEntries(Object.entries(parts).map(([name, text]) => [name, strToU8(text)]));
  return zipSync(files, { level: 6 }) as Uint8Array<ArrayBuffer>;
}
