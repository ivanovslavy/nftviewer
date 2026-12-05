#!/usr/bin/env node
/**
 * Share card for nftviewer.gembait.com (the site is one page: /).
 * Runs as the first step of `npm run build`: reads og:title / og:description from
 * client/index.html (no new copy — the card says what the page says) and writes
 * public/og/nftviewer.png, 1200×630. Same visual language as gembait.com's cards;
 * flat background + palette PNG keeps it ~20–40 KB so WhatsApp shows the large
 * preview. scripts/check-og.mjs (last build step) fails the build if it is wrong.
 * Needs the Inter font on the build host (fonts-inter).
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf-8');
const meta = (p) => {
  const m = html.match(new RegExp(`<meta property="${p}" content="([^"]*)"`));
  if (!m) { console.error(`generate-og-image: index.html has no ${p}`); process.exit(1); }
  return m[1].replace(/&amp;/g, '&');
};
const [name, sub] = meta('og:title').split(/\s+—\s+/); // "NFTViewer — Multi-Chain NFT Gallery by GEMBA IT"
const desc = meta('og:description');
const host = new URL(meta('og:url')).host;

const FONT = "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif";
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function wrap(str, max, lines) {
  const out = []; let cur = '';
  for (const w of String(str).split(/\s+/).filter(Boolean)) {
    if (cur && (cur + ' ' + w).length > max) { out.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w;
  }
  if (cur) out.push(cur);
  if (out.length > lines) { out.length = lines; out[lines - 1] = out[lines - 1].replace(/[,.;:]?$/, '…'); }
  return out;
}
const sub2 = (sub || '').replace(/\s+by GEMBA IT$/, '');
const dl = wrap(desc, 66, 2);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#0a0e1a"/>
  <rect x="40" y="40" width="1120" height="550" rx="24" fill="#151b2e" fill-opacity="0.55" stroke="#5e6472" stroke-opacity="0.22"/>
  <g transform="translate(60, 60) scale(0.15625)">
    <defs><linearGradient id="b" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#4F46E5"/><stop offset="100%" stop-color="#06B6D4"/></linearGradient></defs>
    <circle cx="256" cy="256" r="220" fill="none" stroke="url(#b)" stroke-width="12" opacity="0.3"/>
    <circle cx="256" cy="256" r="170" fill="none" stroke="url(#b)" stroke-width="20"/>
    <path d="M256 130 A126 126 0 1 0 382 256 L300 256" fill="none" stroke="url(#b)" stroke-width="32" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="256" cy="130" r="14" fill="#4F46E5"/><circle cx="382" cy="256" r="14" fill="#06B6D4"/><circle cx="300" cy="256" r="12" fill="#6366F1"/>
  </g>
  <text x="160" y="105" font-family="${FONT}" font-weight="600" font-size="28" fill="#9ba1b4" letter-spacing="3">GEMBA IT</text>
  <line x1="160" y1="124" x2="220" y2="124" stroke="#4F46E5" stroke-width="2"/>
  <text x="88" y="285" font-family="${FONT}" font-size="92" font-weight="700" fill="#e8e9ed" letter-spacing="-1">${esc(name)}</text>
  <text x="88" y="345" font-family="${FONT}" font-size="40" font-weight="600" fill="#e8e9ed">${esc(sub2)}</text>
  <g font-family="${FONT}" font-size="28" fill="#9ba1b4">
    ${dl.map((l, i) => `<text x="88" y="${405 + i * 38}">${esc(l)}</text>`).join('\n    ')}
  </g>
  <g transform="translate(88, 505)">
    <rect width="72" height="44" rx="10" fill="#059669" fill-opacity="0.18" stroke="#059669" stroke-opacity="0.6"/>
    <text x="14" y="29" font-family="${FONT}" font-size="20" font-weight="600" fill="#059669" letter-spacing="1.5">LIVE</text>
  </g>
  <text x="1112" y="535" text-anchor="end" font-family="${FONT}" font-size="22" fill="#5e6472">${esc(host)}</text>
</svg>`;
const out = path.join(ROOT, 'public', 'og');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'nftviewer.svg'), svg + '\n');
await sharp(Buffer.from(svg)).png({ palette: true, colours: 256, compressionLevel: 9, effort: 10 }).toFile(path.join(out, 'nftviewer.png'));
console.log(`OG card: public/og/nftviewer.png (${fs.statSync(path.join(out, 'nftviewer.png')).size} B)`);
