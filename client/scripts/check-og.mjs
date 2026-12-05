#!/usr/bin/env node
/**
 * Build gate for share cards (last step of `npm run build`). Fails LOUDLY (exit 1)
 * unless every URL in dist/sitemap.xml has, in its built HTML: its own og:image
 * (no two pages share one), absolute https:// on this host, a ?v= cache-buster,
 * twitter:image = og:image, summary_large_image, og:image:alt, og:image:type/width/height
 * matching the real file — and the file in dist/ is PNG/JPEG, exactly 1200×630, ≤100 KB.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const MAX_BYTES = 100 * 1000;
const errors = [];
const fail = () => {
  console.error('\n\x1b[41m\x1b[97m OG CHECK FAILED \x1b[0m share card is not right — build stopped:');
  for (const l of errors) console.error('  ✗ ' + l);
  console.error('Fix: client/scripts/generate-og-image.mjs and the og:/twitter: tags in client/index.html.\n');
  process.exit(1);
};
function imageInfo(buf) {
  if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { type: 'image/png', w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    for (let i = 2; i < buf.length;) {
      if (buf[i] !== 0xff) { i++; continue; }
      const m = buf[i + 1];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { type: 'image/jpeg', h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
      i += 2 + buf.readUInt16BE(i + 2);
    }
  }
  return { type: 'unknown', w: 0, h: 0 };
}
const meta = (html, attr, name) => {
  const m = html.match(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`));
  return m ? m[1].replace(/&amp;/g, '&') : null;
};
const smFile = path.join(DIST, 'sitemap.xml');
if (!fs.existsSync(smFile)) { errors.push('dist/sitemap.xml missing'); fail(); }
const urls = [...fs.readFileSync(smFile, 'utf-8').matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
if (!urls.length) { errors.push('dist/sitemap.xml has no <loc>'); fail(); }
const owner = new Map();
for (const u of urls) {
  const { host, pathname } = new URL(u);
  const htmlFile = path.join(DIST, pathname.replace(/\/+$/, ''), 'index.html');
  if (!fs.existsSync(htmlFile)) { errors.push(`${u}: no built page ${path.relative(ROOT, htmlFile)}`); continue; }
  const html = fs.readFileSync(htmlFile, 'utf-8');
  const img = meta(html, 'property', 'og:image');
  if (!img) { errors.push(`${u}: no og:image`); continue; }
  if (!img.startsWith(`https://${host}/`)) errors.push(`${u}: og:image not absolute on https://${host}: ${img}`);
  if (!/\?v=\d+/.test(img)) errors.push(`${u}: og:image has no ?v= cache-buster: ${img}`);
  if (meta(html, 'name', 'twitter:image') !== img) errors.push(`${u}: twitter:image differs from og:image`);
  if (meta(html, 'name', 'twitter:card') !== 'summary_large_image') errors.push(`${u}: twitter:card is not summary_large_image`);
  if (!meta(html, 'property', 'og:image:alt')) errors.push(`${u}: no og:image:alt`);
  const key = img.split('?')[0];
  if (owner.has(key)) errors.push(`${u}: shares ${key} with ${owner.get(key)}`); else owner.set(key, u);
  const file = path.join(DIST, decodeURIComponent(new URL(key).pathname));
  if (!fs.existsSync(file)) { errors.push(`${u}: card file missing: ${path.relative(ROOT, file)}`); continue; }
  const buf = fs.readFileSync(file);
  const info = imageInfo(buf);
  if (buf.length > MAX_BYTES) errors.push(`${u}: card is ${buf.length} B > ${MAX_BYTES} B (WhatsApp crops heavy cards)`);
  if (info.w !== 1200 || info.h !== 630) errors.push(`${u}: card is ${info.w}×${info.h}, must be 1200×630`);
  if (meta(html, 'property', 'og:image:type') !== info.type) errors.push(`${u}: og:image:type ${meta(html, 'property', 'og:image:type')} but file is ${info.type}`);
  if (meta(html, 'property', 'og:image:width') !== String(info.w) || meta(html, 'property', 'og:image:height') !== String(info.h)) errors.push(`${u}: og:image:width/height do not match the file`);
}
if (errors.length) fail();
console.log(`og-check: ${urls.length} page(s), ${owner.size} own card(s) — OK`);
