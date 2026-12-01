import { useCallback, useEffect, useState } from 'react';
import {
  googleTasksToEnvelope,
  isGoogleTasks,
  isNawyBackup,
  nawyToEnvelope,
  type EnvelopeError,
} from '@/core/model';
import type { BackupRepository, SafetyCopy } from '@/core/ports';

/**
 * A file from the old Nawy or from Google Tasks (Takeout) becomes this app's backup text; anything
 * else passes through. Null: an old-Nawy file newer than the converter knows, refused not guessed.
 */
function adapt(text: string, at: number, archiveName: string): string | null {
  try {
    const raw: unknown = JSON.parse(text);
    if (isNawyBackup(raw)) {
      const converted = nawyToEnvelope(raw, at, archiveName);
      return converted.ok ? JSON.stringify(converted.value) : null;
    }
    if (!isGoogleTasks(raw)) return text;
    const converted = googleTasksToEnvelope(raw, at);
    return converted.ok ? JSON.stringify(converted.value) : text;
  } catch {
    return text;
  }
}

/** What the last data action did; the UI turns it into words. */
export type BackupOutcome =
  | { kind: 'exported' }
  | { kind: 'saved'; folder: string }
  | { kind: 'shared' }
  | { kind: 'imported'; total: number; changed: number }
  | { kind: 'restored'; changed: number }
  | { kind: 'error'; code: EnvelopeError['code'] | 'too-big' | 'failed' | 'save-failed' };

export interface SnapshotInfo {
  id: number;
  createdAt: number;
  fromVersion: number;
  kind: 'upgrade' | 'daily';
}

export interface BackupApi {
  snapshots: SnapshotInfo[];
  outcome: BackupOutcome | null;
  /** Reloads the safety copies and clears the last outcome (called when the sheet opens). */
  refresh: () => Promise<void>;
  /** The backup file's text. */
  exportJson: () => Promise<string>;
  /** Tells the person what became of the file (the caller knows: saved, shared, or failed). */
  report: (outcome: BackupOutcome) => void;
  /** Merges a backup file's text into the data. A bad file changes nothing. */
  importText: (text: string) => Promise<void>;
  restore: (id: number) => Promise<void>;
}

const MAX_FILE_CHARS = 20_000_000;
const info = (s: SafetyCopy): SnapshotInfo => ({
  id: s.id as number,
  createdAt: s.createdAt,
  fromVersion: s.fromVersion,
  kind: s.kind,
});

/**
 * Export, import and the pre-upgrade safety copies. `now` is injected (D-005); `nawyArchiveName` is
 * what the old Nawy's archive is called when it is imported (D-050).
 */
export function useBackup(
  repo: BackupRepository,
  now: () => number,
  nawyArchiveName: string,
): BackupApi {
  const [snapshots, setSnapshots] = useState<SnapshotInfo[]>([]);
  const [copies, setCopies] = useState<SafetyCopy[]>([]);
  const [outcome, setOutcome] = useState<BackupOutcome | null>(null);

  // The rolling daily copy: after the first screen is up, so it never slows the start.
  useEffect(() => {
    const timer = setTimeout(() => void repo.autoSnapshot(now()).catch(() => undefined), 3000);
    return () => clearTimeout(timer);
  }, [repo, now]);

  const refresh = useCallback(async () => {
    setOutcome(null);
    try {
      const all = await repo.safetyCopies();
      setCopies(all);
      setSnapshots(all.map(info));
    } catch {
      setSnapshots([]);
    }
  }, [repo]);

  const exportJson = useCallback(async () => {
    return repo.export(now());
  }, [repo, now]);

  const run = useCallback(
    async (text: string, restored: boolean) => {
      if (text.length > MAX_FILE_CHARS) return setOutcome({ kind: 'error', code: 'too-big' });
      try {
        const adapted = adapt(text, now(), nawyArchiveName);
        if (adapted === null) return setOutcome({ kind: 'error', code: 'newer-version' });
        const result = await repo.import(adapted, { now: now() });
        if (!result.ok) return setOutcome({ kind: 'error', code: result.error.code });
        const changed = result.value.changed + result.value.listsChanged;
        setOutcome(
          restored
            ? { kind: 'restored', changed }
            : { kind: 'imported', total: result.value.total + result.value.lists, changed },
        );
      } catch {
        setOutcome({ kind: 'error', code: 'failed' });
      }
    },
    [repo, now, nawyArchiveName],
  );

  const importText = useCallback((text: string) => run(text, false), [run]);
  const restore = useCallback(
    async (id: number) => {
      const copy = copies.find((c) => c.id === id);
      if (copy) await run(copy.json, true);
    },
    [copies, run],
  );

  return { snapshots, outcome, refresh, exportJson, report: setOutcome, importText, restore };
}
