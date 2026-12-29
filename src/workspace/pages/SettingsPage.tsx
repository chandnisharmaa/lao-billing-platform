import { useEffect, useRef, useState } from 'react';
import { ConfirmButton, Field, Notice } from '../../components/ui';
import { BRAND } from '../../config/brand';
import { loadDemo } from '../../demo/demo';
import { formatDate, today } from '../../deadlines/dates';
import { MAX_FILE_BYTES } from '../../documents/extract';
import { download } from '../../exports/download';
import { deleteDemo } from '../../persistence/actions';
import { BackupError, readBackup, writeBackup, type RestoreResult } from '../../persistence/backup';
import { store } from '../../persistence/store';
import { useAppState } from '../../persistence/useStore';
import { VERIFIED_ON } from '../../rules/data/define';
import type { PageProps } from '../App';
import { formatBytes, plural } from '../format';
import { PageHeader } from '../PageHeader';
import { href } from '../router';
import { parseReminders } from './deadlines/DeadlineForm';

export function SettingsPage(_: PageProps) {
  return (
    <>
      <PageHeader title="Settings" intro="Your data, how long things are kept, and what this tool can and can’t do." />
      <div className="settings">
        <StoredData />
        <Backup />
        <Preferences />
        <Demonstration />
        <Deletion />
        <Limits />
      </div>
    </>
  );
}

function StoredData() {
  const state = useAppState();
  const [usage, setUsage] = useState<number | null>(null);
  const [originals, setOriginals] = useState({ count: 0, bytes: 0 });
  const [persistent, setPersistent] = useState<boolean | null>(null);
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    let live = true;
    void store.settled().then(async () => {
      const files = await store.getAllFiles();
      const estimate = await navigator.storage?.estimate?.().catch(() => null);
      const kept = await navigator.storage?.persisted?.().catch(() => null);
      if (!live) return;
      setOriginals({ count: files.length, bytes: files.reduce((n, f) => n + f.bytes.byteLength, 0) });
      setUsage(estimate?.usage ?? null);
      setPersistent(kept ?? null);
    });
    return () => {
      live = false;
    };
  }, [state.logs, state.cases]);

  const rows: [string, string][] = [
    ['Cases', String(state.cases.length)],
    ['Work logs', `${state.logs.length}, with ${plural(state.logs.reduce((n, l) => n + l.entries.length, 0), 'entry', 'entries')}`],
    ['Original files', originals.count ? `${originals.count}, ${formatBytes(originals.bytes)}` : '0'],
    ['Hours requests', String(state.requests.length)],
    ['Deadlines', String(state.deadlines.length)],
    ['Rules added or changed', String(state.ruleEdits.length)],
    ...(usage !== null ? [['Space used by this site', formatBytes(usage)] as [string, string]] : []),
  ];
  return (
    <section className="block" aria-labelledby="stored">
      <h2 id="stored">What is stored in this browser</h2>
      <dl className="facts">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {persistent === false && navigator.storage?.persist && (
        <p className="after">
          Your browser may clear this site’s data when the computer runs low on space.{' '}
          <button
            type="button"
            className="btn-quiet"
            onClick={() =>
              void navigator.storage.persist().then((ok) => {
                setPersistent(ok);
                setAsked(true);
              })
            }
          >
            Ask it to keep the data
          </button>
          {asked && <span className="sub" role="status">The browser declined. It may agree after you use or bookmark the site. Keep a backup.</span>}
        </p>
      )}
      {persistent && <p className="after muted">Your browser has agreed not to clear this data on its own.</p>}
    </section>
  );
}

function Backup() {
  const state = useAppState();
  const [withFiles, setWithFiles] = useState(true);
  const [found, setFound] = useState<RestoreResult | null>(null);
  const [message, setMessage] = useState<{ tone: 'done' | 'error'; text: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const save = async () => {
    await store.settled();
    const files = withFiles ? await store.getAllFiles() : [];
    download(writeBackup(store.getState(), files), `workspace-backup-${today()}.json`, 'application/json');
    store.record('Backup file made', href('settings'));
  };
  const open = async (file: File) => {
    setMessage(null);
    setFound(null);
    try {
      setFound(readBackup(await file.text()));
    } catch (error) {
      setMessage({ tone: 'error', text: error instanceof BackupError ? error.message : 'The file could not be read.' });
    }
  };
  const restore = async () => {
    if (!found) return;
    const { data } = found;
    const { files, settings, ...records } = data;
    await store.putMany(records, files);
    if (settings) await store.saveSettings(settings);
    store.record('Backup restored', href('dashboard'));
    setFound(null);
    setMessage(store.getState().saveError ? null : { tone: 'done', text: 'The backup has been restored.' });
  };

  return (
    <section className="block" aria-labelledby="backup">
      <h2 id="backup">Backup</h2>
      <p className="fieldset-hint">
        A backup is one file holding everything above. It is not encrypted, so store it as carefully as the client files it describes.
      </p>
      <label className="check">
        <input type="checkbox" checked={withFiles} onChange={(e) => setWithFiles(e.target.checked)} />
        Include the original files
      </label>
      <div className="form-actions">
        <button type="button" className="btn btn-primary" onClick={() => void save()} disabled={state.status !== 'ready'}>
          Make a backup file
        </button>
        <input
          ref={input}
          id="backup-file"
          type="file"
          accept="application/json,.json"
          className="visually-hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void open(file);
          }}
        />
        <label htmlFor="backup-file" className="btn">
          Restore from a backup
        </label>
      </div>
      {message && (
        <Notice tone={message.tone} live>
          {message.text}
        </Notice>
      )}
      {found && (
        <Notice tone="caution" title="Restore this backup?" live>
          <p>
            It holds {plural(found.data.cases.length, 'case')}, {plural(found.data.logs.length, 'log')}, {plural(found.data.requests.length, 'request')} and{' '}
            {plural(found.data.deadlines.length, 'deadline')}. Records that also exist here are replaced by the backup’s version. Everything else here stays.
            {found.skipped > 0 && ` ${plural(found.skipped, 'damaged record')} will be skipped.`}
          </p>
          <div className="flag-actions form-gap">
            <button type="button" className="btn btn-small btn-primary" onClick={() => void restore()}>
              Restore
            </button>
            <button type="button" className="btn btn-small" onClick={() => setFound(null)}>
              Cancel
            </button>
          </div>
        </Notice>
      )}
    </section>
  );
}

function Preferences() {
  const { settings } = useAppState();
  const [reminders, setReminders] = useState(settings.defaultReminderDays.join(', '));
  useEffect(() => setReminders(settings.defaultReminderDays.join(', ')), [settings.defaultReminderDays]);
  const parsed = parseReminders(reminders);
  return (
    <section className="block" aria-labelledby="preferences">
      <h2 id="preferences">Preferences</h2>
      <label className="check">
        <input type="checkbox" checked={settings.keepOriginalFiles} onChange={(e) => void store.saveSettings({ ...settings, keepOriginalFiles: e.target.checked })} />
        <span>
          Keep a copy of each uploaded file
          <span className="sub">Lets you compare entries with the original. Turn it off to store only the extracted text of new uploads.</span>
        </span>
      </label>
      <div className="field-grid form-gap">
        <Field label="Reminders for new deadlines, days before" error={parsed ? null : 'Enter whole numbers of days, separated by commas. Up to eight.'}>
          {(p) => (
            <input {...p} type="text" value={reminders} onChange={(e) => setReminders(e.target.value)} onBlur={() => parsed && void store.saveSettings({ ...settings, defaultReminderDays: parsed })} />
          )}
        </Field>
        <Field label="Suggest re-checking rules after">
          {(p) => (
            <select {...p} value={settings.ruleRecheckMonths} onChange={(e) => void store.saveSettings({ ...settings, ruleRecheckMonths: Number(e.target.value) })}>
              {[...new Set([3, 6, 12, settings.ruleRecheckMonths])].sort((a, b) => a - b).map((m) => (
                <option key={m} value={m}>
                  {m} months
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
    </section>
  );
}

function Demonstration() {
  const state = useAppState();
  const loaded = [state.cases, state.logs, state.requests, state.deadlines].some((list) => list.some((r) => r.isDemo));
  const [busy, setBusy] = useState(false);
  return (
    <section className="block" aria-labelledby="demonstration">
      <h2 id="demonstration">Demonstration data</h2>
      <p className="fieldset-hint">Three invented cases with logs, deadlines and a request. They are labelled everywhere they appear and can be removed without touching your own records.</p>
      {loaded ? (
        <button
          type="button"
          className="btn"
          onClick={() => {
            void deleteDemo();
            store.record('Demonstration data removed', null);
          }}
        >
          Remove demonstration data
        </button>
      ) : (
        <button
          type="button"
          className="btn"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void loadDemo().finally(() => setBusy(false));
          }}
        >
          Load demonstration data
        </button>
      )}
    </section>
  );
}

function Deletion() {
  const state = useAppState();
  const [word, setWord] = useState('');
  const [done, setDone] = useState(false);
  const withOriginals = state.logs.filter((l) => l.hasOriginalFile);
  return (
    <section className="block" aria-labelledby="deletion">
      <h2 id="deletion">Delete data</h2>
      <p className="fieldset-hint">Single cases, logs, requests and deadlines are deleted from their own pages. Deleting here can’t be undone.</p>
      <ul className="delete-list">
        <li>
          <span>Stored original files, keeping the extracted entries and reviews</span>
          {withOriginals.length ? (
            <ConfirmButton
              label="Delete original files"
              confirmLabel="Delete files"
              message={`Delete ${plural(withOriginals.length, 'file')}?`}
              onConfirm={() => {
                void store.putMany({ logs: withOriginals.map((l) => ({ ...l, hasOriginalFile: false })) });
                void store.remove({ files: withOriginals.map((l) => l.id) });
                store.record(`${plural(withOriginals.length, 'original file')} deleted`, null);
              }}
            />
          ) : (
            <span className="muted">None stored</span>
          )}
        </li>
        <li>
          <span>The activity list on the dashboard</span>
          {state.activity.length ? (
            <ConfirmButton label="Clear activity" confirmLabel="Clear" message="Clear the list?" onConfirm={() => void store.remove({ activity: state.activity.map((a) => a.id) })} />
          ) : (
            <span className="muted">Empty</span>
          )}
        </li>
      </ul>
      <form
        className="delete-all"
        onSubmit={(event) => {
          event.preventDefault();
          if (word.trim().toLowerCase() !== 'delete') return;
          void store.deleteEverything().then(() => {
            setWord('');
            setDone(true);
          });
        }}
      >
        <Field label="Delete everything" hint="Every case, log, original file, request, deadline, rule change and setting in this browser. Type “delete” to confirm.">
          {(p) => (
            <input
              {...p}
              type="text"
              autoComplete="off"
              value={word}
              onChange={(e) => {
                setWord(e.target.value);
                setDone(false);
              }}
            />
          )}
        </Field>
        <button type="submit" className="btn btn-danger" disabled={word.trim().toLowerCase() !== 'delete'}>
          Delete everything
        </button>
      </form>
      {done && (
        <Notice tone="done" live>
          Everything has been deleted from this browser. Files you exported or backed up are not affected.
        </Notice>
      )}
    </section>
  );
}

function Limits() {
  return (
    <section className="block limits" aria-labelledby="limits">
      <h2 id="limits">What to know before relying on this</h2>
      <h3>Privacy</h3>
      <ul>
        <li>Files are read, checked and stored inside this browser. Nothing is uploaded, and no outside service or tracking is used.</li>
        <li>The pages carry a security policy that tells your browser to refuse requests to any other site. Links to LAO open only when you click them.</li>
        <li>Saved data is not encrypted by this tool. Anyone who can use this browser profile, or who controls this computer, may be able to read it. Browser extensions you have installed may see the page.</li>
        <li>Deleting removes data from the browser’s storage. It may remain recoverable on the disk for a time, as with any deleted file.</li>
        <li>Clearing your browser’s site data deletes everything here. Private windows discard it when closed.</li>
      </ul>
      <h3>Reading documents</h3>
      <ul>
        <li>Scanned PDFs and photos can’t be read. They need text recognition in other software first.</li>
        <li>Files can be up to {MAX_FILE_BYTES / 1024 / 1024} MB, 400 PDF pages and 5,000 entries. Large files depend on your computer’s memory.</li>
        <li>Unusual layouts can be misread. Always compare the entries with your document on the check screen.</li>
      </ul>
      <h3>Checks and rules</h3>
      <ul>
        <li>The checks match wording and arithmetic, in English. They can miss problems and can flag work that is fine.</li>
        <li>
          The built-in rules were read on {formatDate(VERIFIED_ON)}. LAO can change them at any time. Rules marked for manual review are listed in{' '}
          <a href={href('rules')}>LAO Billing Rules</a>.
        </li>
        <li>Reminders appear only while the workspace is open.</li>
        <li>
          {BRAND.independence} {BRAND.notAdvice}
        </li>
      </ul>
    </section>
  );
}
