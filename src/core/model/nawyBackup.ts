import { err, ok, type Result } from './result';
import { APP_ID, SCHEMA_VERSION, type Envelope } from './envelope';
import { MAX_LIST_NAME, type Task, type TaskList } from './types';

// The old Nawy app's backup file (nawy.app) → this app's backup envelope. Pure: the caller supplies
// `now` and the name of the archive list. Ids are derived from the old ones, so importing again
// merges instead of duplicating. The old archive becomes a list of its own and never the trash,
// which empties after TRASH_DAYS. Whether an intention was achieved is kept as it was. Not carried
// over: the pinned intention of the day and the settings (D-050).

/** The newest old-app file format this converter understands. */
const NAWY_SCHEMA_VERSION = 2;
const ARCHIVE_LIST_ID = 'n-archive';
/** Later than any time-based `sortOrder`, so the archive stays below the person's own lists. */
const ARCHIVE_LIST_ORDER = 9_000_000_000_000;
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

function convert(item: Obj, index: number, listId: string | undefined): Task | undefined {
  const text = typeof item['text'] === 'string' ? item['text'].trim() : '';
  if (text === '') return undefined; // the old app ignores these too
  const stamps = ['updatedAt', 'modifiedAt', 'achievedAt', 'archivedAt', 'createdAt'].map(
    (key) => positive(item[key]) ?? 0,
  );
  // The old app's own rule: the latest stamp is the last change. With none it is 0, so importing
  // again never overrides an edit made here.
  const updatedAt = Math.max(...stamps);
  const createdAt = positive(item['createdAt']) ?? updatedAt;
  const own = item['id'];
  const oldId = typeof own === 'string' && own !== '' ? own : `${createdAt}-${hash(text)}`;
  const done = item['status'] === 'achieved';
  // The old app shows the smallest sortOrder first, this one the largest. Its archive is shown
  // newest first.
  const order = item['sortOrder'];
  const position = typeof order === 'number' && Number.isFinite(order) ? order : index;
  // `0 -` rather than a leading minus: it never produces -0.
  const sortOrder = listId ? (positive(item['archivedAt']) ?? updatedAt) : 0 - position * 1000;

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
  if (listId) task.listId = listId;
  return task;
}

/** Converts a parsed backup of the old app to an envelope the normal import accepts. */
export function nawyToEnvelope(
  raw: unknown,
  now: number,
  archiveName: string,
): Result<Envelope, 'not-nawy' | 'newer-version'> {
  if (!isObj(raw) || !isNawyBackup(raw)) return err('not-nawy');
  if (Number(raw['schemaVersion'] ?? raw['version']) > NAWY_SCHEMA_VERSION) {
    return err('newer-version');
  }

  const byId = new Map<string, Task>();
  const collect = (items: unknown, listId: string | undefined) => {
    const records = Array.isArray(items) ? items.filter(isObj) : [];
    for (const [index, item] of records.entries()) {
      const task = convert(item, index, listId);
      if (!task) continue;
      // The same record in both stores: the later change is the truth.
      const other = byId.get(task.id);
      if (!other || task.updatedAt > other.updatedAt) byId.set(task.id, task);
    }
  };
  collect(raw['tasks'], undefined);
  collect(raw['archive'], ARCHIVE_LIST_ID);
  const tasks = [...byId.values()];

  // Stamped as old as can be, so a rename or a delete made here survives the next import.
  const lists: TaskList[] = tasks.some((t) => t.listId === ARCHIVE_LIST_ID)
    ? [
        {
          id: ARCHIVE_LIST_ID,
          name: archiveName.slice(0, MAX_LIST_NAME),
          sortOrder: ARCHIVE_LIST_ORDER,
          createdAt: 0,
          updatedAt: 0,
        },
      ]
    : [];

  return ok({ app: APP_ID, schemaVersion: SCHEMA_VERSION, exportedAt: now, tasks, lists });
}
