import { splitBlanks } from '../analysis/blanks';
import { XML, esc, zipOffice } from './xml';

/** A small Word writer: headings, paragraphs and tables, in the styles a law office would edit. */
export type DocBlock =
  | { type: 'title' | 'heading' | 'subheading' | 'paragraph' | 'note'; text: string }
  | { type: 'table'; columns: { heading: string; width: number; right?: boolean }[]; rows: string[][] };

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const STYLE = { title: 'Title', heading: 'Heading1', subheading: 'Heading2', paragraph: 'Normal', note: 'Note' } as const;

function run(text: string, props = ''): string {
  const lines = text.split('\n');
  return lines
    .map((line, i) => `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}${i ? '<w:br/>' : ''}<w:t xml:space="preserve">${esc(line)}</w:t></w:r>`)
    .join('');
}

/** Blanks keep their highlight in Word, so an unfinished one cannot be missed. */
function runs(text: string, bold = false): string {
  const base = bold ? '<w:b/>' : '';
  return splitBlanks(text)
    .map((part) => run(part.text, part.blank ? `${base}<w:highlight w:val="yellow"/>` : base))
    .join('');
}

function paragraph(text: string, style: string, extra = '', bold = false): string {
  return `<w:p><w:pPr><w:pStyle w:val="${style}"/>${extra}</w:pPr>${runs(text, bold)}</w:p>`;
}

function table(block: Extract<DocBlock, { type: 'table' }>): string {
  const total = block.columns.reduce((n, c) => n + c.width, 0);
  const widths = block.columns.map((c) => Math.round((c.width / total) * 9360));
  const row = (cells: string[], heading: boolean) =>
    `<w:tr><w:trPr><w:cantSplit/>${heading ? '<w:tblHeader/>' : ''}</w:trPr>${cells
      .map((cell, i) => {
        const align = block.columns[i]?.right ? '<w:jc w:val="right"/>' : '';
        return `<w:tc><w:tcPr><w:tcW w:w="${widths[i]}" w:type="dxa"/></w:tcPr>${paragraph(cell, 'TableText', align, heading)}</w:tc>`;
      })
      .join('')}</w:tr>`;
  const line = (side: string, size: number, color: string) => `<w:${side} w:val="single" w:sz="${size}" w:space="0" w:color="${color}"/>`;
  return (
    `<w:tbl><w:tblPr><w:tblW w:w="9360" w:type="dxa"/><w:tblBorders>${line('top', 6, '14253F')}${line('bottom', 6, 'B4B1A7')}${line('insideH', 4, 'DCD9D0')}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="60" w:type="dxa"/><w:right w:w="60" w:type="dxa"/></w:tblCellMar></w:tblPr>` +
    `<w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${row(block.columns.map((c) => c.heading), true)}${block.rows.map((r) => row(r, false)).join('')}</w:tbl>` +
    '<w:p><w:pPr><w:pStyle w:val="Normal"/></w:pPr></w:p>'
  );
}

const style = (id: string, name: string, ppr: string, rpr: string, based = true) =>
  `<w:style w:type="paragraph"${id === 'Normal' ? ' w:default="1"' : ''} w:styleId="${id}"><w:name w:val="${name}"/>${based && id !== 'Normal' ? '<w:basedOn w:val="Normal"/>' : ''}<w:qFormat/><w:pPr>${ppr}</w:pPr><w:rPr>${rpr}</w:rPr></w:style>`;

export function buildDocx(blocks: DocBlock[], options: { footer?: string } = {}): Uint8Array<ArrayBuffer> {
  const body = blocks
    .map((b) =>
      b.type === 'table'
        ? table(b)
        : b.text
            .split(/\n{2,}/)
            .map((part) => paragraph(part, STYLE[b.type]))
            .join(''),
    )
    .join('');
  const field = (name: string) =>
    `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> ${name} </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>`;
  const serif = '<w:rFonts w:ascii="Georgia" w:hAnsi="Georgia" w:cs="Georgia"/>';
  return zipOffice({
    '[Content_Types].xml': `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>`,
    '_rels/.rels': `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
    'word/_rels/document.xml.rels': `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>`,
    'word/styles.xml':
      `${XML}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:lang w:val="en-CA"/></w:rPr></w:rPrDefault></w:docDefaults>` +
      style('Normal', 'Normal', '<w:spacing w:after="140" w:line="276" w:lineRule="auto"/>', '') +
      style('Title', 'Title', '<w:spacing w:after="200"/>', `${serif}<w:color w:val="14253F"/><w:sz w:val="36"/>`) +
      style('Heading1', 'heading 1', '<w:keepNext/><w:spacing w:before="320" w:after="100"/><w:outlineLvl w:val="0"/>', `${serif}<w:color w:val="14253F"/><w:sz w:val="26"/>`) +
      style('Heading2', 'heading 2', '<w:keepNext/><w:spacing w:before="200" w:after="60"/><w:outlineLvl w:val="1"/>', '<w:b/><w:color w:val="14253F"/>') +
      style('Note', 'Note', '<w:spacing w:after="140"/>', '<w:color w:val="545B65"/><w:sz w:val="19"/>') +
      style('TableText', 'Table Text', '<w:spacing w:before="40" w:after="40"/>', '<w:sz w:val="20"/>') +
      '</w:styles>',
    'word/footer1.xml': `${XML}<w:ftr ${W}><w:p><w:pPr><w:pStyle w:val="Note"/><w:tabs><w:tab w:val="right" w:pos="9360"/></w:tabs></w:pPr>${run(options.footer ?? '')}<w:r><w:tab/><w:t xml:space="preserve">Page </w:t></w:r>${field('PAGE')}<w:r><w:t xml:space="preserve"> of </w:t></w:r>${field('NUMPAGES')}</w:p></w:ftr>`,
    'word/document.xml': `${XML}<w:document ${W} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${body}<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1296" w:left="1440" w:header="720" w:footer="620" w:gutter="0"/></w:sectPr></w:body></w:document>`,
  });
}
