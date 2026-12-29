import { strFromU8, unzipSync } from 'fflate';
import { DocumentError } from './types';

const MAX_UNPACKED = 200 * 1024 * 1024;

/** Unpacks the parts we need from an Office file, refusing files that expand beyond reason. */
export function readZip(bytes: Uint8Array, wanted: (name: string) => boolean): Map<string, string> {
  let total = 0;
  let oversized = false;
  let encrypted = false;
  let parts: Record<string, Uint8Array>;
  try {
    parts = unzipSync(bytes, {
      filter: (file) => {
        if (file.name === 'EncryptedPackage') encrypted = true;
        if (!wanted(file.name)) return false;
        total += file.originalSize;
        if (total > MAX_UNPACKED) oversized = true;
        return !oversized;
      },
    });
  } catch {
    throw new DocumentError(
      'This file is damaged',
      'It could not be unpacked. Open it in Word or Excel, save a new copy, and upload that copy.',
    );
  }
  if (oversized) throw new DocumentError('This file is too large to read', 'It expands to more than 200 MB. Split it into smaller files.');
  if (encrypted) throw new DocumentError('This file is password-protected', 'Remove the password in Word or Excel, then upload it again.');
  return new Map(Object.entries(parts).map(([name, data]) => [name, strFromU8(data)]));
}

export function parseXml(text: string): Document {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length)
    throw new DocumentError('This file is damaged', 'Part of it could not be read. Save a new copy and upload that.');
  return doc;
}

export function childrenNamed(node: Element, name: string): Element[] {
  return Array.from(node.children).filter((c) => c.localName === name);
}

export function descendants(node: Element | Document, name: string): Element[] {
  return Array.from(node.getElementsByTagNameNS('*', name));
}

export function attr(node: Element | undefined, name: string): string | null {
  if (!node) return null;
  return Array.from(node.attributes).find((a) => a.localName === name)?.value ?? null;
}
