import { wrapText, type ShareCard, type ShareImageResult } from '@/core/model';
import { downloadBlob, shareBlobFile } from './files';
import { isNativeApp } from './native/env';
import { shareNativeImage } from './native/share';

// The picture of an intention (ADR 0054): drawn on a canvas in the colours of the theme on screen,
// then handed to the system share sheet, or saved as a PNG where there is none.

const W = 1080;
const H = 1350;
const MAX_LINES = 6;
const FILENAME = 'nawy-intention.png';

const css = (name: string, fallback: string): string =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

function loadIcon(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    setTimeout(() => resolve(null), 3000); // never hold the share back for an icon
    img.src = new URL('icons/icon-192.png', document.baseURI).href;
  });
}

/** Draws the card. Null where there is no canvas (or it could not be encoded). */
export async function renderShareCard(card: ShareCard): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  // The font is loaded on demand: drawing before it arrives would use the fallback.
  await document.fonts?.load('700 56px Cairo').catch(() => undefined);
  const icon = await loadIcon();

  const page = css('--page', '#f7f8fa');
  const surface = css('--card', '#ffffff');
  const ink = css('--ink', '#1a1a1a');
  const muted = css('--muted', '#6b7280');
  const brand = css('--brand', '#2a60d8');
  const soft = css('--brand-soft', '#e4edff');
  const side = card.rtl ? W - 108 : 108; // where the header text starts
  const align = card.rtl ? 'right' : 'left';
  ctx.direction = card.rtl ? 'rtl' : 'ltr';

  ctx.fillStyle = page;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = surface;
  ctx.beginPath();
  ctx.roundRect(58, 58, W - 116, H - 116, 42);
  ctx.fill();

  // Header: the icon on one side, the name and what this is on the other.
  const iconX = card.rtl ? 108 : W - 108 - 84;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(iconX, 112, 84, 84, 22);
  ctx.clip();
  if (icon) ctx.drawImage(icon, iconX, 112, 84, 84);
  else {
    ctx.fillStyle = brand;
    ctx.fillRect(iconX, 112, 84, 84);
  }
  ctx.restore();
  ctx.textAlign = align;
  ctx.fillStyle = ink;
  ctx.font = '700 48px Cairo, sans-serif';
  ctx.fillText(card.brand, side, 160);
  ctx.fillStyle = muted;
  ctx.font = '500 28px Cairo, sans-serif';
  ctx.fillText(card.caption, side, 204);

  // The intention, on a soft panel, centred.
  ctx.fillStyle = soft;
  ctx.beginPath();
  ctx.roundRect(108, 330, W - 216, 640, 30);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = ink;
  ctx.font = '700 58px Cairo, sans-serif';
  const lines = wrapText(card.title, W - 300, (s) => ctx.measureText(s).width, MAX_LINES);
  const lineHeight = 88;
  const top = 650 - ((lines.length - 1) * lineHeight) / 2 - (card.detail ? 30 : 0);
  lines.forEach((line, i) => ctx.fillText(line, W / 2, top + i * lineHeight));
  if (card.detail) {
    ctx.fillStyle = brand;
    ctx.font = '600 36px Cairo, sans-serif';
    ctx.fillText(card.detail, W / 2, top + lines.length * lineHeight + 20);
  }

  ctx.fillStyle = muted;
  ctx.font = '700 34px Cairo, sans-serif';
  ctx.fillText(card.footer, W / 2, 1230);
  ctx.fillStyle = brand;
  ctx.fillRect(W / 2 - 130, 1262, 260, 5);

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Draws the card and shares it (system sheet) or, where there is none, downloads it. */
export async function shareCardImage(card: ShareCard): Promise<ShareImageResult> {
  try {
    const blob = await renderShareCard(card);
    if (!blob) return 'failed';
    if (isNativeApp()) return await shareNativeImage(FILENAME, await toBase64(blob), card.brand);
    const file = new File([blob], FILENAME, { type: 'image/png' });
    const shared = await shareBlobFile(file, card.brand);
    if (shared !== 'unsupported') return shared;
    downloadBlob(FILENAME, blob);
    return 'saved';
  } catch {
    return 'failed';
  }
}
