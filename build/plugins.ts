import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import type { Plugin } from 'vite';
import { BRAND, BUSINESS } from '../src/config/brand.ts';

const ROOT = resolve(import.meta.dirname, '..');

/**
 * The production pages carry a Content Security Policy that limits every network request to the
 * site's own origin. This is what makes "your files aren't uploaded" something the browser
 * enforces: even a bug in this code, or in a dependency, could not send a docket elsewhere.
 * It is applied at build time only, because the dev server needs inline scripts.
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

export function contentSecurityPolicy(): Plugin {
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: () => [
        { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY }, injectTo: 'head-prepend' },
      ],
    },
  };
}

/* ---------------------------------------------------------- policy pages */

const esc = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const MARK =
  '<svg width="24" height="24" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="23" fill="none" stroke="#0f2440" stroke-width="13"/><path d="M32 1.5A30.5 30.5 0 0 1 49.93 7.32L41.99 18.25A17 17 0 0 0 32 15Z" fill="#bb2518" stroke="#fff" stroke-width="2.5"/></svg>';

function contact(): string {
  const { legalName, email, address, issues } = BUSINESS;
  const lines: string[] = [];
  if (legalName) lines.push(`${BRAND.name} is run by ${esc(legalName)}${address ? `, ${esc(address)}` : ''}.`);
  if (email) lines.push(`Email <a href="mailto:${esc(email)}">${esc(email)}</a>. Please leave out your clients’ names and details.`);
  else
    lines.push(
      `Write to us on <a href="${esc(issues)}" rel="noopener noreferrer">the project’s GitHub page</a>. Anyone can read what you post there, so never include a client’s name or details.`,
    );
  return lines.map((l) => `<p>${l}</p>`).join('\n');
}

/** Shared header, footer and contact details for the plain HTML policy pages. */
export function policyPages(): Plugin {
  const parts: Record<string, () => string> = {
    header: () => `<a class="skip-link" href="#main">Skip to content</a>
<header class="policy-header"><div class="policy-wrap"><a class="wordmark" href="../">${MARK}${BRAND.name} <span>${BRAND.place}</span></a> <a class="btn btn-primary" href="../workspace/">Try ${BRAND.name}</a></div></header>`,
    footer: () => `<footer class="policy-footer"><div class="policy-wrap"><nav aria-label="Policies"><a href="../privacy/">Privacy</a> <a href="../terms/">Terms</a> <a href="../accessibility/">Accessibility</a> <a href="../licences.txt">Open source licences</a></nav><p>${esc(BRAND.independence)}</p></div></footer>`,
    contact,
    updated: () => `Last updated ${BUSINESS.policiesUpdated}`,
  };
  return {
    name: 'policy-pages',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => html.replace(/<!--part:(\w+)-->/g, (whole, name: string) => parts[name]?.() ?? whole),
    },
  };
}

/* ------------------------------------------------- open source licences */

/** Everything that ships in the built site. Their licences ask for this notice to travel with them. */
export const SHIPPED = ['react', 'react-dom', 'scheduler', 'pdfjs-dist', 'fflate', '@fontsource-variable/instrument-sans', '@fontsource-variable/source-serif-4'];

export function licences(): Plugin {
  return {
    name: 'licences',
    apply: 'build',
    generateBundle() {
      const sections = SHIPPED.map((name) => {
        const folder = join(ROOT, 'node_modules', name);
        const { version, license } = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')) as { version: string; license: string };
        return `${name} ${version} (${license})\n${'='.repeat(72)}\n\n${readFileSync(join(folder, 'LICENSE'), 'utf8').trim()}\n`;
      });
      this.emitFile({
        type: 'asset',
        fileName: 'licences.txt',
        source: `${BRAND.name} is built with the open source software and typefaces below.\n\n\n${sections.join('\n\n')}`,
      });
    },
  };
}

/* ---------------------------------------------------------- offline use */

const filesIn = (folder: string): string[] =>
  readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });

/** Typefaces for scripts the site doesn't use are fetched only if a page ever needs one. */
const OPTIONAL = /-(cyrillic|greek|vietnamese|latin-ext|extra|cyrillic-ext|greek-ext)-/;

/** Writes the service worker with a list of this build's own files. */
export function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const built = Object.keys(bundle).filter((f) => !OPTIONAL.test(f));
        const fixed = filesIn(join(ROOT, 'public'))
          .map((f) => relative(join(ROOT, 'public'), f).replace(/\\/g, '/'))
          .filter((f) => !f.startsWith('.'));
        const html = ['index.html', 'workspace/index.html', 'privacy/index.html', 'terms/index.html', 'accessibility/index.html'];
        const files = [...new Set([...built, ...fixed, ...html])].sort();
        const hash = createHash('sha256');
        files.forEach((f) => hash.update(f));
        Object.values(bundle).forEach((f) => hash.update(f.type === 'chunk' ? f.code : f.source));
        const template = readFileSync(join(ROOT, 'build/sw.template.js'), 'utf8');
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          // Folder addresses are what people visit, so index.html files are stored under them.
          source: template
            .replace('__VERSION__', hash.digest('hex').slice(0, 12))
            .replace("['__FILES__']", JSON.stringify(files.map((f) => f.replace(/(^|\/)index\.html$/, '$1') || './'), null, 2)),
        });
      },
    },
  };
}
