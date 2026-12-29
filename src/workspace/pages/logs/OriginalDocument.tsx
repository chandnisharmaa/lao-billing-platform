import type { PDFDocumentProxy } from 'pdfjs-dist';
import { useEffect, useRef, useState } from 'react';
import { Notice } from '../../../components/ui';
import { extractDocument, fingerprint } from '../../../documents/extract';
import type { ExtractedDocument } from '../../../documents/types';
import type { StoredFile, WorkLog } from '../../../domain/types';
import { download } from '../../../exports/download';
import { store } from '../../../persistence/store';
import { formatBytes } from '../../format';

/** Shows the uploaded file as received, with the fingerprint taken on upload. */
export function OriginalDocument({ log }: { log: WorkLog }) {
  const [file, setFile] = useState<StoredFile | null | undefined>(undefined);
  const [intact, setIntact] = useState<boolean | null>(null);

  useEffect(() => {
    let live = true;
    void store.getFile(log.id).then(async (found) => {
      if (!live) return;
      setFile(found ?? null);
      if (found && log.sha256) {
        const now = await fingerprint(new Uint8Array(found.bytes));
        if (live) setIntact(now === log.sha256);
      }
    });
    return () => {
      live = false;
    };
  }, [log.id, log.sha256]);

  if (file === undefined) return <p className="loading">Opening the original…</p>;
  if (file === null)
    return (
      <Notice title="No copy of the original was kept">
        Only the extracted text of {log.fileName} is stored here, because keeping originals was turned off in Settings or the copy was deleted.
      </Notice>
    );
  return (
    <>
      <div className="original-bar">
        <p>
          {file.name}, {formatBytes(file.bytes.byteLength)}.{' '}
          {intact === true && 'This is the file exactly as you uploaded it.'}
          {intact === false && <strong>This copy no longer matches the file you uploaded.</strong>}
          {log.sha256 && (
            <span className="sub">
              SHA-256 fingerprint: <span className="hash">{log.sha256}</span>
            </span>
          )}
        </p>
        <button type="button" className="btn btn-small" onClick={() => download(file.bytes, file.name, file.type || 'application/octet-stream')}>
          Download original
        </button>
      </div>
      {log.fileKind === 'pdf' ? <PdfPreview bytes={file.bytes} /> : <TextPreview file={file} />}
    </>
  );
}

function PdfPreview({ bytes }: { bytes: ArrayBuffer }) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [failed, setFailed] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let opened: PDFDocumentProxy | null = null;
    let live = true;
    void import('../../../documents/pdf')
      .then(({ loadPdf }) => loadPdf(new Uint8Array(bytes)))
      .then((doc) => {
        opened = doc;
        if (live) setPdf(doc);
        else void doc.loadingTask.destroy();
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
      void opened?.loadingTask.destroy();
    };
  }, [bytes]);

  useEffect(() => {
    const target = canvas.current;
    if (!pdf || !target) return;
    let cancelled = false;
    let task: { cancel: () => void; promise: Promise<unknown> } | null = null;
    void pdf.getPage(page).then((p) => {
      if (cancelled) return;
      const scale = Math.min(2, Math.max(1, window.devicePixelRatio)) * 1.35;
      const viewport = p.getViewport({ scale });
      target.width = viewport.width;
      target.height = viewport.height;
      target.style.aspectRatio = `${viewport.width} / ${viewport.height}`;
      task = p.render({ canvas: target, viewport });
      task.promise.catch((error: Error) => {
        if (!cancelled && error.name !== 'RenderingCancelledException') setFailed(true);
      });
    });
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [pdf, page]);

  if (failed)
    return <Notice tone="caution" title="The preview could not be drawn">Download the original to open it in your PDF reader. The entries that were read are not affected.</Notice>;
  if (!pdf) return <p className="loading" role="status">Drawing the page…</p>;
  return (
    <div className="pdf-preview">
      <div className="pager">
        <button type="button" className="btn btn-small" disabled={page <= 1} onClick={() => setPage(page - 1)}>
          Previous page
        </button>
        <span role="status">
          Page {page} of {pdf.numPages}
        </span>
        <button type="button" className="btn btn-small" disabled={page >= pdf.numPages} onClick={() => setPage(page + 1)}>
          Next page
        </button>
      </div>
      <canvas ref={canvas} role="img" aria-label={`Page ${page} of the original document`} />
    </div>
  );
}

function TextPreview({ file }: { file: StoredFile }) {
  const [doc, setDoc] = useState<ExtractedDocument | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    extractDocument(new Uint8Array(file.bytes), file.name).then(
      (d) => live && setDoc(d),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [file]);
  if (failed) return <Notice tone="caution" title="The preview could not be shown">Download the original to open it.</Notice>;
  if (!doc) return <p className="loading">Opening the original…</p>;
  return (
    <div className="paper">
      <p className="muted">The contents as stored in the file, without its fonts or page layout.</p>
      {doc.lines.slice(0, 1000).map((line) => (
        <p key={line.number}>{line.text}</p>
      ))}
      {doc.grids.map((grid) => (
        <div key={grid.label} className="paper-table" tabIndex={0} role="region" aria-label={grid.label}>
          {doc.grids.length > 1 && <h3>{grid.label}</h3>}
          <table>
            <tbody>
              {grid.rows.slice(0, 1000).map((row) => (
                <tr key={row.number}>
                  {row.cells.map((cell, i) => (
                    <td key={i}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}
