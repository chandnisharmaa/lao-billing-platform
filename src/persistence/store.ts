import {
  DEFAULT_SETTINGS,
  type Activity,
  type CaseRecord,
  type Deadline,
  type HoursRequest,
  type Settings,
  type StoredFile,
  type WorkLog,
} from '../domain/types';
import type { RuleEdit } from '../rules/types';
import { Database, type CollectionName, type HasId } from './db';

export interface AppState {
  status: 'loading' | 'ready' | 'unavailable';
  cases: CaseRecord[];
  logs: WorkLog[];
  requests: HoursRequest[];
  deadlines: Deadline[];
  ruleEdits: RuleEdit[];
  activity: Activity[];
  settings: Settings;
  /** Set when the browser refused the last write, so the interface can say so. */
  saveError: string | null;
}

export interface RecordTypes {
  cases: CaseRecord;
  logs: WorkLog;
  requests: HoursRequest;
  deadlines: Deadline;
  ruleEdits: RuleEdit;
  activity: Activity;
}

type StateCollection = keyof RecordTypes;
const STATE_COLLECTIONS: StateCollection[] = ['cases', 'logs', 'requests', 'deadlines', 'ruleEdits', 'activity'];
const ACTIVITY_LIMIT = 200;
const CHANNEL = 'tenths-workspace';

const EMPTY: AppState = {
  status: 'loading',
  cases: [],
  logs: [],
  requests: [],
  deadlines: [],
  ruleEdits: [],
  activity: [],
  settings: DEFAULT_SETTINGS,
  saveError: null,
};

export function newId(): string {
  return crypto.randomUUID();
}

/**
 * In-memory state backed by IndexedDB. Screens read the state synchronously; every change is
 * written straight away, in order, and a failed write is reported rather than hidden.
 */
export class Store {
  private state: AppState = EMPTY;
  private listeners = new Set<() => void>();
  private db: Database | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private channel: BroadcastChannel | null = null;

  constructor(private readonly dbName?: string) {}

  getState = (): AppState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private set(patch: Partial<AppState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }

  async load(): Promise<void> {
    try {
      this.db ??= await Database.open(this.dbName);
      await this.refresh();
      this.set({ status: 'ready' });
    } catch {
      // Private windows in some browsers refuse storage. The workspace says so and carries on in memory.
      this.set({ status: 'unavailable' });
      return;
    }
    if (typeof BroadcastChannel !== 'undefined' && !this.channel) {
      this.channel = new BroadcastChannel(CHANNEL + (this.dbName ?? ''));
      this.channel.onmessage = () => void this.queue.then(() => this.refresh());
    }
  }

  private async refresh() {
    const db = this.db!;
    const [cases, logs, requests, deadlines, ruleEdits, activity, settings] = await Promise.all([
      db.getAll<CaseRecord>('cases'),
      db.getAll<WorkLog>('logs'),
      db.getAll<HoursRequest>('requests'),
      db.getAll<Deadline>('deadlines'),
      db.getAll<RuleEdit>('ruleEdits'),
      db.getAll<Activity>('activity'),
      db.get<Settings & HasId>('settings', 'settings'),
    ]);
    activity.sort((a, b) => b.at.localeCompare(a.at));
    const { id: _id, ...saved } = settings ?? { id: '' };
    this.set({
      cases,
      logs,
      requests,
      deadlines,
      ruleEdits,
      activity,
      settings: { ...DEFAULT_SETTINGS, ...saved },
    });
  }

  private write(changes: Parameters<Database['write']>[0]): Promise<void> {
    const run = this.queue.then(async () => {
      if (!this.db) return;
      try {
        await this.db.write(changes);
        if (this.state.saveError) this.set({ saveError: null });
        this.channel?.postMessage('changed');
      } catch (error) {
        const full = error instanceof DOMException && error.name === 'QuotaExceededError';
        this.set({
          saveError: full
            ? 'Your browser’s storage for this site is full, so the last change was not saved. Delete stored original files or old logs in Settings, then try again.'
            : 'Your browser refused to save the last change. Export a backup from Settings before closing this tab.',
        });
      }
    });
    this.queue = run;
    return run;
  }

  /** Resolves when every change made so far has been written. */
  settled(): Promise<unknown> {
    return this.queue;
  }

  put<K extends StateCollection>(collection: K, record: RecordTypes[K]): Promise<void> {
    return this.putMany({ [collection]: [record] } as Partial<{ [C in StateCollection]: RecordTypes[C][] }>);
  }

  putMany(records: Partial<{ [K in StateCollection]: RecordTypes[K][] }>, files: StoredFile[] = []): Promise<void> {
    const patch: Partial<AppState> = {};
    const changes: Parameters<Database['write']>[0] = [];
    for (const collection of STATE_COLLECTIONS) {
      const incoming = records[collection] as HasId[] | undefined;
      if (!incoming?.length) continue;
      const byId = new Map((this.state[collection] as HasId[]).map((r) => [r.id, r]));
      incoming.forEach((r) => byId.set(r.id, r));
      (patch as Record<string, unknown>)[collection] = [...byId.values()];
      changes.push({ collection, put: incoming });
    }
    if (files.length) changes.push({ collection: 'files', put: files });
    this.set(patch);
    return this.write(changes);
  }

  update<K extends StateCollection>(collection: K, id: string, change: (record: RecordTypes[K]) => RecordTypes[K]) {
    const current = (this.state[collection] as RecordTypes[K][]).find((r) => r.id === id);
    if (!current) return Promise.resolve();
    return this.put(collection, change(current));
  }

  remove(targets: Partial<Record<CollectionName, string[]>>): Promise<void> {
    const patch: Partial<AppState> = {};
    const changes: Parameters<Database['write']>[0] = [];
    for (const [collection, ids] of Object.entries(targets) as [CollectionName, string[]][]) {
      if (!ids.length) continue;
      if ((STATE_COLLECTIONS as string[]).includes(collection)) {
        const gone = new Set(ids);
        const key = collection as StateCollection;
        (patch as Record<string, unknown>)[key] = (this.state[key] as HasId[]).filter((r) => !gone.has(r.id));
      }
      changes.push({ collection, remove: ids });
    }
    this.set(patch);
    return this.write(changes);
  }

  saveSettings(settings: Settings): Promise<void> {
    this.set({ settings });
    return this.write([{ collection: 'settings', put: [{ id: 'settings', ...settings } as HasId] }]);
  }

  async getFile(id: string): Promise<StoredFile | undefined> {
    return this.db?.get<StoredFile>('files', id);
  }

  async getAllFiles(): Promise<StoredFile[]> {
    return this.db ? this.db.getAll<StoredFile>('files') : [];
  }

  record(text: string, link: string | null, isDemo = false): void {
    const item: Activity = { id: newId(), at: new Date().toISOString(), text, link, isDemo };
    const activity = [item, ...this.state.activity];
    const dropped = activity.slice(ACTIVITY_LIMIT).map((a) => a.id);
    this.set({ activity: activity.slice(0, ACTIVITY_LIMIT) });
    void this.write([{ collection: 'activity', put: [item], remove: dropped }]);
  }

  /** Removes every record and stored file. Rule edits and settings go too. */
  async deleteEverything(): Promise<void> {
    await this.queue;
    await this.db?.clear();
    this.set({ ...EMPTY, status: this.state.status });
    this.channel?.postMessage('changed');
  }

  close() {
    this.channel?.close();
    this.channel = null;
    this.db?.close();
    this.db = null;
  }
}

export const store = new Store();
