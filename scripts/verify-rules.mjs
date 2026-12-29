/**
 * Checks every quotation in the rules database against LAO's published documents.
 *
 *   npm run verify:rules
 *
 * Downloads each cited document, then confirms that each quotation still appears, and for PDFs
 * that it is still on the page cited. Exits with an error if anything has moved or changed.
 * This is a maintenance tool. The product itself never contacts LAO or any other server.
 */
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(require.resolve('pdfjs-dist/legacy/build/pdf.worker.min.mjs')).href;

const server = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' });
const { BUILT_IN_RULES } = await server.ssrLoadModule('/src/rules/data/index.ts');
const { DOCUMENTS } = await server.ssrLoadModule('/src/rules/data/documents.ts');
await server.close();

/** Letters and digits only, so line breaks, bullets and quotation marks do not matter. */
const key = (text) => text.normalize('NFKC').toLowerCase().replace(/[^a-z0-9$.]+/g, '').replace(/\.(?!\d)/g, '');
const decode = (html) =>
  html
    .replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&(amp|nbsp|quot|lt|gt|rsquo|lsquo|ldquo|rdquo|ndash|mdash);/g, ' ');

async function pagesOf(document) {
  const response = await fetch(document.url, { signal: AbortSignal.timeout(90_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  if (document.kind === 'page') return [key(decode(await response.text()))];
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await response.arrayBuffer()), verbosity: 0 }).promise;
  const pages = [];
  for (let n = 1; n <= pdf.numPages; n += 1) {
    const content = await (await pdf.getPage(n)).getTextContent();
    pages.push(key(content.items.map((i) => i.str ?? '').join(' ')));
  }
  await pdf.loadingTask.destroy();
  return pages;
}

const problems = [];
let checked = 0;
for (const document of DOCUMENTS) {
  const cited = BUILT_IN_RULES.flatMap((rule) => rule.sources.filter((s) => s.documentId === document.id && s.quote).map((s) => ({ rule, ...s })));
  let pages;
  try {
    pages = await pagesOf(document);
  } catch (error) {
    problems.push(`${document.title}: could not be downloaded (${error.message})`);
    continue;
  }
  let good = 0;
  for (const { rule, quote, pdfPage, locator } of cited) {
    checked += 1;
    const wanted = key(quote);
    const found = pages.map((page, i) => (page.includes(wanted) ? i + 1 : 0)).filter(Boolean);
    if (!found.length) {
      // A quotation may run over a page break.
      const spans = pages.findIndex((page, i) => i + 1 < pages.length && (page + pages[i + 1]).includes(wanted));
      problems.push(spans >= 0 ? `${rule.id}: quotation spans pages ${spans + 1}–${spans + 2} (${locator})` : `${rule.id}: quotation not found (${document.title}, ${locator})`);
    } else if (pdfPage && !found.includes(pdfPage)) problems.push(`${rule.id}: cited on page ${pdfPage}, found on ${found.slice(0, 5).join(', ')} (${document.title})`);
    else good += 1;
  }
  console.log(`${document.title}: ${good} of ${cited.length} quotations confirmed`);
}
console.log(`\n${BUILT_IN_RULES.length} rules, ${checked} quotations checked`);
if (problems.length) {
  console.error(`\n${problems.length} to look at:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log('Every quotation was found where the rule says it is.');
