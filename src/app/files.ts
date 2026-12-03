import { isNativeApp } from './native/env';
import { shareNativeFile, shareNativeText } from './native/share';

/**
 * File helpers: the only place that touches Blob URLs and anchors. Inside the Android app a WebView
 * cannot download, so files go through the system share sheet (native/share.ts); the backup's own
 * «download» saves to the phone instead (backupFiles.ts).
 */
export function downloadText(filename: string, text: string, type = 'application/json'): void {
  if (isNativeApp()) {
    void shareNativeFile(filename, text);
    return;
  }
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  // Revoke after the browser has started the download.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const jsonFile = (filename: string, text: string) =>
  new File([text], filename, { type: 'application/json' });

/** Can this browser hand a file to the system share sheet (save to Drive, send to oneself...)? */
export function canShareFile(): boolean {
  if (isNativeApp()) return true;
  if (typeof navigator === 'undefined' || !navigator.canShare) return false;
  try {
    return navigator.canShare({ files: [jsonFile('x.json', '{}')] });
  } catch {
    return false;
  }
}

/** Shares the file through the system sheet. False if the person cancelled or it failed. */
export async function shareText(filename: string, text: string): Promise<boolean> {
  if (isNativeApp()) return shareNativeFile(filename, text);
  try {
    await navigator.share({ files: [jsonFile(filename, text)], title: filename });
    return true;
  } catch {
    return false;
  }
}

/** Copies text to the clipboard. False if the browser refused. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Can this browser open the system share sheet for text? */
export const canShareText = (): boolean =>
  isNativeApp() || (typeof navigator !== 'undefined' && typeof navigator.share === 'function');

/** Shares text through the system sheet. False if the person cancelled or it failed. */
export async function shareTextOnly(title: string, text: string): Promise<boolean> {
  if (isNativeApp()) return shareNativeText(title, text);
  try {
    await navigator.share({ title, text });
    return true;
  } catch {
    return false;
  }
}

/** Saves a binary file the browser's way (an anchor with a Blob URL). */
export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Hands a picture to the system share sheet where the browser can; false: it cannot. */
export async function shareBlobFile(
  file: File,
  title: string,
): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (typeof navigator === 'undefined' || !navigator.canShare) return 'unsupported';
  try {
    if (!navigator.canShare({ files: [file] })) return 'unsupported';
    await navigator.share({ files: [file], title });
    return 'shared';
  } catch (e) {
    return e instanceof DOMException && e.name === 'AbortError' ? 'cancelled' : 'unsupported';
  }
}

