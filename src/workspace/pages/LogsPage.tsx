import { useRef, useState } from 'react';
import { EmptyState, Notice } from '../../components/ui';
import { ACCEPTED, extractDocument, fingerprint } from '../../documents/extract';
import { DocumentError, type ExtractedDocument } from '../../documents/types';
import { useAppState } from '../../persistence/useStore';
import type { PageProps } from '../App';
import { PageHeader } from '../PageHeader';
import { href } from '../router';
import { LogRows } from '../tables';
import { ImportStep } from './logs/ImportStep';
import { LogPage } from './logs/LogPage';

export interface LoadedFile {
  name: string;
  type: string;
  bytes: Uint8Array;
  sha256: string;
  doc: ExtractedDocument;
}

export function LogsPage({ route }: PageProps) {
  const { logs } = useAppState();
  const [loaded, setLoaded] = useState<LoadedFile | null>(null);
  const [problem, setProblem] = useState<{ title: string; message: string } | null>(null);
  const [reading, setReading] = useState<string | null>(null);

  if (route.id) {
    const log = logs.find((l) => l.id === route.id);
    return log ? (
      <LogPage key={log.id} log={log} route={route} />
    ) : (
      <>
        <PageHeader title="Log not found" back={{ href: href('logs'), label: 'Review Work Log' }} />
        <p>It may have been deleted from this browser.</p>
      </>
    );
  }

  const open = async (file: File) => {
    setProblem(null);
    setReading(file.name);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const [sha256, doc] = await Promise.all([fingerprint(bytes), extractDocument(bytes, file.name)]);
      setLoaded({ name: file.name, type: file.type, bytes, sha256, doc });
    } catch (error) {
      setProblem(
        error instanceof DocumentError
          ? { title: error.title, message: error.message }
          : { title: 'This file could not be read', message: 'Try saving it again as a PDF, .docx, .xlsx or CSV file.' },
      );
    } finally {
      setReading(null);
    }
  };

  if (loaded) return <ImportStep file={loaded} caseId={route.query.get('case')} onCancel={() => setLoaded(null)} />;

  return (
    <>
      <PageHeader
        title="Review Work Log"
        intro="Upload a log and Tenths will check every entry against LAO’s rules. Your file isn’t changed, and it stays on this device."
      />
      {problem && (
        <Notice tone="error" title={problem.title}>
          {problem.message}
        </Notice>
      )}
      <Upload onFile={(file) => void open(file)} reading={reading} />
      <section className="block">
        <h2>Your logs</h2>
        {logs.length ? <LogRows logs={logs} empty="" /> : <EmptyState title="No logs yet">Upload one above to get started.</EmptyState>}
      </section>
    </>
  );
}

function Upload({ onFile, reading }: { onFile: (file: File) => void; reading: string | null }) {
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <div
      className={over ? 'upload is-over' : 'upload'}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const file = e.dataTransfer.files[0];
        if (file && !reading) onFile(file);
      }}
    >
      <input
        ref={input}
        id="log-file"
        type="file"
        accept={ACCEPTED}
        className="visually-hidden"
        disabled={reading !== null}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) onFile(file);
        }}
      />
      <label htmlFor="log-file" className="btn btn-primary">
        Choose a file
      </label>
      <p>
        {reading ? (
          <span role="status">Reading {reading}…</span>
        ) : (
          <>
            or drop it here. PDF, Word (.docx), Excel (.xlsx) and CSV all work, up to 25 MB.
            <span className="sub">Scanned PDFs won’t work, because they’re pictures of the page.</span>
          </>
        )}
      </p>
    </div>
  );
}
