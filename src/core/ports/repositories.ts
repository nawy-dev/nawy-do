import type {
  EnvelopeError,
  EnvelopeOptions,
  ListOrderChange,
  OrderChange,
  ListColor,
  ListPatch,
  Repeat,
  Result,
  Step,
  Task,
  TaskList,
  TaskPatch,
} from '../model';

// Ports (D-024): what the application needs from storage, written as interfaces in the core. The
// features and UI depend on these, never on Dexie. `data/` holds the adapter that implements them
// on IndexedDB; tests use an in-memory one. Swapping storage means a new adapter, no other change.
// Every method takes `now` explicitly: nothing below the app reads the clock (D-005).

export interface NewTaskOptions {
  listId?: string;
  starred?: boolean;
  due?: string;
  dueTime?: string;
  repeat?: Repeat;
  repeatEvery?: number;
  repeatUntil?: string;
  remindBefore?: number;
  repeatTimes?: number;
  notes?: string;
  steps?: Step[];
}

/** Calls `onChange` now and after every change (also from another tab); returns the unsubscribe. */
export type Watch<T> = (
  onChange: (items: T[]) => void,
  onError: (error: unknown) => void,
) => () => void;

export interface TaskRepository {
  /** Live tasks, in display order: not deleted and not archived. */
  watch: Watch<Task>;
  add(id: string, title: string, now: number, options?: NewTaskOptions): Promise<Task>;
  edit(id: string, patch: TaskPatch, now: number): Promise<Task | undefined>;
  /** `today` (civil date) is where a repeating task's next occurrence is counted from. */
  complete(id: string, now: number, today: string): Promise<Task | undefined>;
  reopen(id: string, now: number): Promise<Task | undefined>;
  /** A tombstone; nothing is removed (D-006). */
  remove(id: string, now: number): Promise<Task | undefined>;
  /** Undo of `remove`: does nothing if the task is gone or was already restored. */
  restore(previous: Task, now: number): Promise<Task | undefined>;
  saveOrder(changes: readonly OrderChange[], now: number): Promise<number>;
  /** `listId` undefined moves them to the main list. Returns how many changed. */
  moveToList(ids: readonly string[], listId: string | undefined, now: number): Promise<number>;
  completeMany(ids: readonly string[], now: number, today: string): Promise<number>;
  /** Moves the given tasks to the trash; returns how many were moved. */
  removeMany(ids: readonly string[], now: number): Promise<number>;
  /**
   * Pins the task as the intention of `day`, unpinning the day's previous one; `undefined` unpins
   * it. False when the task is missing, deleted or archived.
   */
  setIntention(id: string, day: string | undefined, now: number): Promise<boolean>;
  /** The archive: tasks put away, the most recently archived first. They are not in `watch`. */
  watchArchive: Watch<Task>;
  /** Puts tasks in the archive; returns how many changed. */
  archiveMany(ids: readonly string[], now: number): Promise<number>;
  /** Takes tasks out of the archive, back where they were; returns how many changed. */
  unarchiveMany(ids: readonly string[], now: number): Promise<number>;
  /** The trash: deleted tasks whose content is still kept, newest deletion first. */
  watchTrash: Watch<Task>;
  /** Takes a task out of the trash; does nothing if it is not there. */
  restoreFromTrash(id: string, now: number): Promise<Task | undefined>;
  /** Compacts the given trashed tasks to content-less tombstones; returns how many. */
  deleteForever(ids: readonly string[], now: number): Promise<number>;
  /** Housekeeping at start-up: compacts old trash and drops expired tombstones. Never throws. */
  tidy(now: number): Promise<void>;
}

export type AddListResult = { ok: true; list: TaskList } | { ok: false; reason: 'empty' | 'limit' };

export interface ListRepository {
  /** Live lists in display order. */
  watch: Watch<TaskList>;
  add(id: string, name: string, now: number, color?: ListColor): Promise<AddListResult>;
  edit(id: string, patch: ListPatch, now: number): Promise<TaskList | undefined>;
  remove(id: string, now: number): Promise<TaskList | undefined>;
  restore(previous: TaskList, now: number): Promise<TaskList | undefined>;
  saveOrder(changes: readonly ListOrderChange[], now: number): Promise<number>;
  /** Deleted lists whose name is still kept (the trash), newest deletion first. */
  watchTrash: Watch<TaskList>;
  /** Takes a list out of the trash (last in the order); undefined if it is not there or the limit is reached. */
  restoreFromTrash(id: string, now: number): Promise<TaskList | undefined>;
  /** Compacts the given trashed lists to content-less tombstones; returns how many. */
  deleteForever(ids: readonly string[], now: number): Promise<number>;
}

export type ImportResult = Result<
  { total: number; changed: number; lists: number; listsChanged: number },
  EnvelopeError
>;

/** A safety copy taken before a schema upgrade (D-017). `json` is a backup file of that version. */
export interface SafetyCopy {
  id: number;
  createdAt: number;
  fromVersion: number;
  json: string;
  /** `daily`: the rolling automatic copy; `upgrade`: taken before a schema change. */
  kind: 'upgrade' | 'daily';
}

export interface BackupRepository {
  /** The backup file's text. */
  export(now: number): Promise<string>;
  /** Parse first, write after, all or nothing; existing data is merged, not replaced (D-006). */
  import(text: string, options?: EnvelopeOptions): Promise<ImportResult>;
  safetyCopies(): Promise<SafetyCopy[]>;
  /** Takes the rolling daily copy if one is due. Never throws. */
  autoSnapshot(now: number): Promise<'saved' | 'skipped' | 'failed'>;
}

/** Everything the app gets from storage. */
export interface Repositories {
  tasks: TaskRepository;
  lists: ListRepository;
  backup: BackupRepository;
}
