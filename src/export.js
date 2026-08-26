import { FORMAT_DIMENSIONS } from './model.js';
import { exportSvgText } from './render.js';

function filename(title, extension) {
  const safe = (title || 'just-fucking-draw-it').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  return `${safe || 'cartoon'}.${extension}`;
}

function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function downloadSvg(strip, title) {
  const svg = exportSvgText(strip);
  downloadBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), filename(title, 'svg'));
}

export async function stripToPngBlob(strip, scale = 1) {
  await document.fonts?.ready;
  const dims = FORMAT_DIMENSIONS[strip.format];
  const svg = exportSvgText(strip);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.decoding = 'async';
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(dims.width * scale);
    canvas.height = Math.round(dims.height * scale);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error('PNG export failed.')), 'image/png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function downloadPng(strip, title, scale = 1) {
  const blob = await stripToPngBlob(strip, scale);
  downloadBlob(blob, filename(title, 'png'));
}

export async function copyPng(strip) {
  const blob = await stripToPngBlob(strip, 1);
  if (!navigator.clipboard?.write || !globalThis.ClipboardItem) throw new Error('Image copying is not supported by this browser.');
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
}

export async function nativeShare(strip, title) {
  if (!navigator.share) throw new Error('Native sharing is not supported here.');
  const blob = await stripToPngBlob(strip, 1);
  const file = new File([blob], filename(title, 'png'), { type: 'image/png' });
  if (navigator.canShare && !navigator.canShare({ files: [file] })) throw new Error('This browser cannot share image files.');
  await navigator.share({ title: title || 'Just F*cking Draw It', files: [file] });
}