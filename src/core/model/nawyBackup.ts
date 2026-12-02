import { err, ok, type Result } from './result';
import { APP_ID, SCHEMA_VERSION, type Envelope } from './envelope';
import type { Task } from './types';

// The old Nawy app's backup file (nawy.app) → this app's backup envelope. Pure: the caller supplies
// `now`. Ids are derived from the old ones, so importing again merges instead of duplicating. The
// old archive goes to this app's archive (`archivedAt`), never the trash, which empties after
// TRASH_DAYS. Whether an intention was achieved is kept as it was. Not carried over: the pinned
// intention of the day and the settings (ADR 0050, 0052).

/** The newest old-app file format this converter understands. */
const NAWY_SCHEMA_VERSION = 2;
const MAX_TITLE = 1000;
const MAX_NOTES = 20_000;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** True for a backup file of the old app. Its early exports carry no `app` field. */
export function isNawyBackup(raw: unknown): boolean {
  return (
    isObj(raw) &&
    (raw['app'] === 'nawy' || raw['app'] === undefined) &&
    Array.isArray(raw['tasks']) &&
    Array.isArray(raw['archive']) &&
    isObj(raw['settings'])
  );
}

const positive = (v: unknown): number | undefined => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

/** A short stable hash, for the rare old record without an id. */
function hash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

function convert(item: Obj, index: number, archived: boolean): Task | undefined {
  const text = typeof item['text'] === 'string' ? item['text'].trim() : '';
  if (text === '') return undefined; // the old app ignores these too
  const stamps = ['updatedAt', 'modifiedAt', 'achievedAt', 'archivedAt', 'createdAt'].map(
    (key) => positive(item[key]) ?? 0,
  );
  // The old app's own rule: the latest stamp is the last change. With none it is 0, so importing
  // again never overrides an edit made here. An archived record is one tick newer: the first
  // version of this import put the archive in a list, and on a re-import the record with
  // `archivedAt` must beat that one.
  const updatedAt = Math.max(...stamps) + (archived ? 1 : 0);
  const createdAt = positive(item['createdAt']) ?? updatedAt;
  const own = item['id'];
  const oldId = typeof own === 'string' && own !== '' ? own : `${createdAt}-${hash(text)}`;
  const done = item['status'] === 'achieved';
  // The old app shows the smallest sortOrder first, this one the largest. A restored archived
  // task lands on top, like a new one.
  const order = item['sortOrder'];
  const position = typeof order === 'number' && Number.isFinite(order) ? order : index;
  const archivedAt = positive(item['archivedAt']) ?? updatedAt;
  // `0 -` rather than a leading minus: it never produces -0.
  const sortOrder = archived ? archivedAt : 0 - position * 1000;

  const firstLine = (text.split('\n', 1)[0] ?? '').trim();
  const title = firstLine.slice(0, MAX_TITLE);
  const task: Task = {
    id: `n-${oldId}`.slice(0, 100),
    title,
    status: done ? 'done' : 'open',
    starred: item['starred'] === true,
    sortOrder,
    createdAt,
    updatedAt,
  };
  // The title is one line here: a longer intention keeps its whole text in the notes.
  if (title !== text) task.notes = text.slice(0, MAX_NOTES);
  if (done) task.doneAt = positive(item['achievedAt']) ?? updatedAt;
  if (archived) task.archivedAt = archivedAt;
  return task;
}

/** Converts a parsed backup of the old app to an envelope the normal import accepts. */
export function nawyToEnvelope(
  raw: unknown,
  now: number,
): Result<Envelope, 'not-nawy' | 'newer-version'> {
  if (!isObj(raw) || !isNawyBackup(raw)) return err('not-nawy');
  if (Number(raw['schemaVersion'] ?? raw['version']) > NAWY_SCHEMA_VERSION) {
    return err('newer-version');
  }

  const byId = new Map<string, Task>();
  const collect = (items: unknown, archived: boolean) => {
    const records = Array.isArray(items) ? items.filter(isObj) : [];
    for (const [index, item] of records.entries()) {
      const task = convert(item, index, archived);
      if (!task) continue;
      // The same record in both stores: the later change is the truth.
      const other = byId.get(task.id);
      if (!other || task.updatedAt > other.updatedAt) byId.set(task.id, task);
    }
  };
  collect(raw['tasks'], false);
  collect(raw['archive'], true);

  return ok({
    app: APP_ID,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now,
    tasks: [...byId.values()],
    lists: [],
  });
}
