import type {
  ListColor,
  ShareImageResult,
  ListPatch,
  Selection,
  SortMode,
  Task,
  TaskList,
  TaskPatch,
  TrashEntry,
} from '@/core/model';
import type { Offers } from './Drawer';
import type { Outcome, SnapshotItem, StorageStatus } from '../backup';

/** Everything the «بياناتي» sheet needs; the screen only shows it. */
export interface DataProps {
  storage: StorageStatus;
  snapshots: SnapshotItem[];
  outcome: Outcome | null;
  /** Called when the sheet opens (loads the safety copies, clears the last result). */
  onOpen: () => void;
  onExport: () => void;
  /** Hands the backup to the system share sheet; absent where the browser cannot. */
  onShare?: () => void;
  /** When the last backup file was taken, already formatted; absent: never. */
  lastExport?: string;
  onImport: (file: File) => void;
  onRestore: (id: number) => void;
}

/** The trash sheet: what was deleted lately (the content is kept for 30 days). */
export interface TrashProps {
  items: TrashEntry[];
  /** The current time, for «deleted N days ago». */
  now: number;
  onRestore: (entry: TrashEntry) => void;
  onDelete: (entries: TrashEntry[]) => void;
  /** The list limit is reached, so a deleted list cannot come back yet. */
  listsFull: boolean;
}

/** The archive sheet: tasks put away on purpose, out of every view and out of search. */
export interface ArchiveProps {
  /** Newest first. */
  items: Task[];
  /** The current time, for «archived N days ago». */
  now: number;
  onRestore: (ids: string[]) => void;
  /** To the trash (restorable for 30 days), not gone for good. */
  onDelete: (ids: string[]) => void;
}

/** The statistics sheet: the tasks on screen plus these. */
export interface StatsProps {
  archived: Task[];
  /** The civil day of a timestamp in the device's time zone. */
  dayOf: (ms: number) => string;
}

export interface TasksScreenProps {
  data: DataProps;
  trash: TrashProps;
  archive: ArchiveProps;
  stats: StatsProps;
  /** Set when it is time to ask for a backup; «خُد نسخة» opens «بياناتي», «بعدين» hides it. */
  /** Overdue and due-today counts to flag when the app opens; «اعرضها» goes to «اليوم». */
  dueNotice?: { overdue: number; today: number; onShow: () => void; onLater: () => void };
  backupNudge?: { onLater: () => void };
  tasks: Task[];
  lists: TaskList[];
  today: string;
  /** The time of day now (`HH:MM`): what «snooze» counts from. */
  nowTime: string;
  newId: () => string;
  selection: Selection;
  ready: boolean;
  failed: boolean;
  /** A save did not go through: say so, the data on screen is unchanged. */
  writeFailed: boolean;
  editing: Task | undefined;
  /** The task or list just deleted (at most one is offered for undo). */
  /** The newest deletion; `more` = how many older ones can be undone after it. */
  removed: { kind: 'task' | 'list'; label: string; more: number } | null;
  sort: SortMode;
  onSort: (mode: SortMode) => void;
  /** Set when a new app version is waiting. */
  applyUpdate: (() => void) | undefined;
  /** Install and alerts offers for the side menu. */
  offers: Offers;
  /** Opened by the «new intention» shortcut: focus the add field. */
  focusAdd: boolean;
  /** Counts the icon shortcut's «new intention» taps while the app runs: each change opens the add sheet. */
  addRequest?: number;
  onSelect: (s: Selection) => void;
  /** `literal`: save the text as typed, without reading dates and so on out of it. */
  onAdd: (text: string, literal: boolean) => void;
  onToggle: (t: Task) => void;
  onStar: (t: Task) => void;
  onOpen: (t: Task) => void;
  onMove: (id: string, toIndex: number, shown: readonly string[]) => void;
  /** Moves the selected tasks to a list (`undefined`: the main list). */
  onMoveMany: (ids: string[], listId: string | undefined) => void;
  onCompleteMany: (ids: string[]) => void;
  onRemoveMany: (ids: string[]) => void;
  /** Puts the tasks in the archive. */
  onArchive: (ids: string[]) => void;
  /** Pins the task as today's intention (`on`), or unpins it. */
  onIntention: (t: Task, on: boolean) => void;
  onClose: () => void;
  /** Copies text to the clipboard; resolves to whether it worked. */
  onCopy: (text: string) => Promise<boolean>;
  /** Hands the task to the phone's calendar (a .ics file with an alarm). */
  onCalendar: (task: Task) => void;
  /** Set where the browser can share text. */
  onShare?: ((title: string, text: string) => Promise<boolean>) | undefined;
  /** Draws the task as a picture and shares it (or saves it where there is no share sheet). */
  onShareImage: (task: Task) => Promise<ShareImageResult>;
  onSave: (t: Task, patch: TaskPatch) => void;
  onRemove: (t: Task) => void;
  /** Adds a copy of the task (same list, date, notes and steps; steps unchecked). */
  onDuplicate: (t: Task) => void;
  onAddList: (name: string, color?: ListColor) => Promise<TaskList | 'empty' | 'limit' | 'failed'>;
  onEditList: (list: TaskList, patch: ListPatch) => void;
  onDeleteList: (list: TaskList) => void;
  onMoveList: (list: TaskList, delta: -1 | 1) => void;
  onUndo: () => void;
  onDismissUndo: () => void;
}
