import { migrateStrip, validateStrip } from './model.js';

function bytesToBase64Url(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/g, '');
}

function base64UrlToBytes(value) {
  let base64 = value.replaceAll('-', '+').replaceAll('_', '/');
  while (base64.length % 4) base64 += '=';
  const binary = atob(base64);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function gzip(bytes) {
  if (!globalThis.CompressionStream) return null;
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function gunzip(bytes) {
  if (!globalThis.DecompressionStream) throw new Error('This browser cannot open compressed share links.');
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function encodeStrip(strip) {
  const json = JSON.stringify(strip);
  const raw = new TextEncoder().encode(json);
  const compressed = await gzip(raw);
  if (compressed && compressed.length < raw.length) return `#s1:g.${bytesToBase64Url(compressed)}`;
  return `#s1:r.${bytesToBase64Url(raw)}`;
}

export async function decodeStrip(hash) {
  if (!hash?.startsWith('#s1:')) return null;
  const payload = hash.slice(4);
  const dot = payload.indexOf('.');
  if (dot < 0) throw new Error('Malformed share link.');
  const codec = payload.slice(0, dot);
  const data = base64UrlToBytes(payload.slice(dot + 1));
  const bytes = codec === 'g' ? await gunzip(data) : data;
  const json = new TextDecoder().decode(bytes);
  return validateStrip(migrateStrip(JSON.parse(json)));
}