import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import subsetFont from 'subset-font';
import * as si from 'simple-icons';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CARDS = path.join(__dirname, 'cards');
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8'));

/* ---------- helpers ---------- */
const THEMES = {
  light: { bg: '#FBF3EC', border: '#EAD3CC', text: '#1E0B0C', muted: '#7A5E5A', sq: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'] },
  dark: { bg: '#140A0B', border: '#2E1A1C', text: '#FBF3EC', muted: '#A98F8B', sq: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'] }
};
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash32(s) {
  let h = 2166136261;
  for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const hex7 = (s) => hash32(s).toString(16).padStart(8, '0').slice(0, 7);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n1 = (n) => +Number(n).toFixed(1);
const fmt = (n) => (n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'k' : String(n));
const dly = (d) => `style="animation-delay:${d.toFixed(2)}s"`;
const fmtDate = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

let CH = new Set();
function txt(x, y, s, o) {
  for (const c of String(s)) CH.add(c);
  const { size = 16, weight = 400, fill, anchor = 'start', cls = '', delay } = o;
  const extra = (cls ? ` class="${cls}"` : '') + (delay !== undefined ? ' ' + dly(delay) : '');
  return `<text x="${n1(x)}" y="${n1(y)}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${extra}>${esc(s)}</text>`;
}
function typed(x, y, s, o, d0, step) {
  let out = '';
  const cw = o.size * 0.6;
  [...s].forEach((ch, i) => {
    if (ch === ' ') return;
    CH.add(ch);
    out += `<text x="${n1(x + i * cw)}" y="${y}" font-size="${o.size}" font-weight="${o.weight || 400}" fill="${o.fill}" class="fade" ${dly(d0 + i * step)}>${esc(ch)}</text>`;
  });
  return out;
}
const sqr = (x, y, s, cls, extra = '') => `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(s)}" height="${n1(s)}" rx="${n1(s * 0.22)}" class="${cls}"${extra ? ' ' + extra : ''}/>`;
function wrap(str, max, lines) {
  const words = String(str).split(/\s+/).filter(Boolean);
  const out = []; let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > max) { out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim();
  }
  if (cur) out.push(cur);
  if (out.length > lines) { out.length = lines; out[lines - 1] = out[lines - 1].replace(/.{0,2}$/, '') + '...'; }
  return out;
}

/* ---------- fonts ---------- */
const FD = path.join(__dirname, 'node_modules/@fontsource/jetbrains-mono/files');
const FONTS = { 400: fs.readFileSync(path.join(FD, 'jetbrains-mono-latin-400-normal.woff')), 700: fs.readFileSync(path.join(FD, 'jetbrains-mono-latin-700-normal.woff')) };
async function fontCss(chars) {
  const text = [...chars].join('');
  let css = '';
  for (const w of [400, 700]) {
    const buf = await subsetFont(FONTS[w], text, { targetFormat: 'woff2' });
    css += `@font-face{font-family:'JB';font-weight:${w};src:url(data:font/woff2;base64,${Buffer.from(buf).toString('base64')}) format('woff2')}`;
  }
  return css;
}

/* ---------- svg shell ---------- */
function shell({ w, h, T, body, css = '', label }, th, fonts) {
  const sq = th.sq;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">
<style>
${fonts}
text{font-family:'JB','JetBrains Mono',ui-monospace,Menlo,Consolas,monospace}
.c0{fill:${sq[0]}}.c1{fill:${sq[1]}}.c2{fill:${sq[2]}}.c3{fill:${sq[3]}}.c4{fill:${sq[4]}}
.pop,.fade,.drop,.flip,.grow,.sweep{animation-duration:${T}s;animation-iteration-count:infinite;animation-fill-mode:both;animation-timing-function:ease-out;transform-box:fill-box;transform-origin:center}
.pop{animation-name:pop}.fade{animation-name:fade}.drop{animation-name:drop}.flip{animation-name:flip}
.grow{animation-name:grow;transform-origin:top}
@keyframes pop{0%{opacity:0;transform:scale(.3)}5%{opacity:1;transform:scale(1)}80%{opacity:1;transform:scale(1)}88%,100%{opacity:0;transform:scale(.3)}}
@keyframes fade{0%{opacity:0}5%{opacity:1}80%{opacity:1}88%,100%{opacity:0}}
@keyframes drop{0%{opacity:0;transform:translateY(-34px)}6%{opacity:1;transform:translateY(0)}80%{opacity:1;transform:translateY(0)}88%,100%{opacity:0;transform:translateY(-34px)}}
@keyframes flip{0%{opacity:0;transform:scaleY(0)}6%{opacity:1;transform:scaleY(1)}80%{opacity:1;transform:scaleY(1)}88%,100%{opacity:0;transform:scaleY(0)}}
@keyframes grow{0%{opacity:0;transform:scaleY(0)}12%{opacity:1;transform:scaleY(1)}80%{opacity:1;transform:scaleY(1)}88%,100%{opacity:0;transform:scaleY(1)}}
${css}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="14" fill="${th.bg}" stroke="${th.border}"/>
${body}
</svg>
`;
}

const outputs = [];
async function emit(name, build) {
  CH = new Set([' ']);
  const res = { light: build(THEMES.light), dark: build(THEMES.dark) };
  const fonts = await fontCss(CH);
  fs.mkdirSync(CARDS, { recursive: true });
  for (const k of ['light', 'dark']) fs.writeFileSync(path.join(CARDS, `${name}-${k}.svg`), shell(res[k], THEMES[k], fonts));
  outputs.push({ name, label: res.light.label, w: res.light.w, h: res.light.h });
}

/* ---------- data ---------- */
function sampleData() {
  const R = rng(7);
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  const start = new Date(today); start.setUTCDate(start.getUTCDate() - 364 - today.getUTCDay());
  const weeks = []; let total = 0; let d = new Date(start);
  while (d <= today) {
    const w = { contributionDays: [] };
    for (let i = 0; i < 7 && d <= today; i++) {
      const wd = d.getUTCDay();
      let c = R() < 0.35 ? 0 : Math.floor(R() * 9 * (wd === 0 || wd === 6 ? 0.4 : 1));
      total += c;
      w.contributionDays.push({ date: d.toISOString().slice(0, 10), contributionCount: c, weekday: wd });
      d = new Date(d); d.setUTCDate(d.getUTCDate() + 1);
    }
    weeks.push(w);
  }
  return {
    stats: { commits: 412, prs: 38, issues: 12, stars: 21, repos: 18, followers: 9 },
    calendar: { totalContributions: total, weeks },
    languages: [{ name: 'TypeScript', size: 38 }, { name: 'JavaScript', size: 27 }, { name: 'Python', size: 18 }, { name: 'PHP', size: 9 }, { name: 'Dart', size: 8 }],
    repos: {}
  };
}
let data, isSample = false;
try { data = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'github.json'), 'utf8')); }
catch { data = sampleData(); isSample = true; }
const sampleTag = (th, w) => (isSample ? txt(w - 28, 40, 'Sample data', { size: 12, fill: th.muted, anchor: 'end' }) : '');

/* ---------- pixel font + avatar ---------- */
const F5 = {
  A: '01110|10001|10001|11111|10001|10001|10001', B: '11110|10001|10001|11110|10001|10001|11110', C: '01110|10001|10000|10000|10000|10001|01110',
  D: '11110|10001|10001|10001|10001|10001|11110', E: '11111|10000|10000|11110|10000|10000|11111', F: '11111|10000|10000|11110|10000|10000|10000',
  G: '01110|10001|10000|10111|10001|10001|01111', H: '10001|10001|10001|11111|10001|10001|10001', I: '01110|00100|00100|00100|00100|00100|01110',
  J: '00111|00010|00010|00010|00010|10010|01100', K: '10001|10010|10100|11000|10100|10010|10001', L: '10000|10000|10000|10000|10000|10000|11111',
  M: '10001|11011|10101|10101|10001|10001|10001', N: '10001|11001|10101|10011|10001|10001|10001', O: '01110|10001|10001|10001|10001|10001|01110',
  P: '11110|10001|10001|11110|10000|10000|10000', Q: '01110|10001|10001|10001|10101|10010|01101', R: '11110|10001|10001|11110|10100|10010|10001',
  S: '01111|10000|10000|01110|00001|00001|11110', T: '11111|00100|00100|00100|00100|00100|00100', U: '10001|10001|10001|10001|10001|10001|01110',
  V: '10001|10001|10001|10001|10001|01010|00100', W: '10001|10001|10001|10101|10101|11011|10001', X: '10001|10001|01010|00100|01010|10001|10001',
  Y: '10001|10001|01010|00100|00100|00100|00100', Z: '11111|00001|00010|00100|01000|10000|11111',
  0: '01110|10001|10011|10101|11001|10001|01110', 1: '00100|01100|00100|00100|00100|00100|01110', 2: '01110|10001|00001|00010|00100|01000|11111',
  3: '11110|00001|00001|01110|00001|00001|11110', 4: '00010|00110|01010|10010|11111|00010|00010', 5: '11111|10000|11110|00001|00001|10001|01110',
  6: '00110|01000|10000|11110|10001|10001|01110', 7: '11111|00001|00010|00100|01000|01000|01000', 8: '01110|10001|10001|01110|10001|10001|01110',
  9: '01110|10001|10001|01111|00001|00010|01100', '-': '00000|00000|00000|11111|00000|00000|00000', '.': '00000|00000|00000|00000|00000|01100|01100',
  ' ': '00000|00000|00000|00000|00000|00000|00000'
};

async function loadGrid() {
  const N = 40;
  const file = ['avatar.jpg', 'avatar.jpeg', 'avatar.png'].map((f) => path.join(__dirname, f)).find((f) => fs.existsSync(f));
  const grid = Array.from({ length: N }, () => Array(N).fill(0));
  if (!file) {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const dh = Math.hypot((c - 19.5) / 9.5, (r - 15) / 11.5);
      const ds = Math.hypot((c - 19.5) / 17, (r - 41) / 11);
      if (dh < 1) grid[r][c] = dh < 0.45 ? 4 : dh < 0.75 ? 3 : 2;
      else if (ds < 1) grid[r][c] = ds < 0.6 ? 2 : 1;
    }
    return grid;
  }
  const { data: px } = await sharp(file).rotate().flatten({ background: '#ffffff' })
    .resize(N, N, { fit: 'cover', position: 'attention' }).greyscale().raw().toBuffer({ resolveWithObject: true });
  const lum = Array.from(px, (v) => v / 255);
  const border = [];
  for (let i = 0; i < N; i++) { border.push(lum[i], lum[(N - 1) * N + i], lum[i * N], lum[i * N + N - 1]); }
  border.sort((a, b) => a - b);
  const bg = border[Math.floor(border.length / 2)];
  const diffs = lum.map((v) => Math.abs(v - bg));
  const sorted = [...diffs].sort((a, b) => a - b);
  const ref = Math.max(0.15, sorted[Math.floor(sorted.length * 0.95)]);
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const v = diffs[r * N + c] / ref;
    grid[r][c] = v < 0.18 ? 0 : v < 0.4 ? 1 : v < 0.65 ? 2 : v < 0.85 ? 3 : 4;
  }
  return grid;
}

/* ---------- icons ---------- */
const ICONS = Object.values(si).filter((v) => v && v.slug && v.path);
function findIcon(item) {
  const slug = (item.slug || '').toLowerCase();
  const slugify = (s) => s.toLowerCase().replace(/#/g, 'sharp').replace(/\+/g, 'plus').replace(/\./g, 'dot').replace(/[^a-z0-9]/g, '');
  return ICONS.find((i) => i.slug === slug) || ICONS.find((i) => i.title.toLowerCase() === item.name.toLowerCase()) || ICONS.find((i) => i.slug === slugify(item.name));
}
function linkIcon(kind, x, y, size, color) {
  const k = size / 24;
  const g = (inner) => `<g transform="translate(${x} ${y}) scale(${k})" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</g>`;
  if (kind === 'instagram') return g('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".6" fill="' + color + '"/>');
  if (kind === 'email') return g('<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M3 7.5l9 6.5 9-6.5"/>');
  if (kind === 'linkedin') return g('<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10.5V16M8 7.8v.01M12 16v-5.5M12 12.5c0-1.4 1-2.2 2.3-2.2 1.4 0 2.2.9 2.2 2.4V16"/>');
  if (kind === 'github') return g('<path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12 12 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"/>');
  return g('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.4 3.9 5.4 3.9 9s-1.3 6.6-3.9 9c-2.6-2.4-3.9-5.4-3.9-9S9.4 5.4 12 3z"/>');
}

/* ---------- cards ---------- */
const title = (th, x, y, s) => txt(x, y, '$', { size: 20, weight: 700, fill: th.sq[3] }) + txt(x + 24, y, s, { size: 20, weight: 700, fill: th.text });

function buildHeader(grid) {
  return (th) => {
    const w = 1280, h = 420; const sq = th.sq;
    let b = '', cols = '';
    const px0 = 40, py0 = 30, pp = 9;
    for (let c = 0; c < 40; c++) {
      let g = '';
      for (let r = 0; r < 40; r++) {
        const l = grid[r][c];
        if (l === 0) b += sqr(px0 + c * pp, py0 + r * pp, 7.4, 'c0');
        else g += sqr(px0 + c * pp, py0 + r * pp, 7.4, 'c' + l);
      }
      if (g) cols += `<g class="fade" ${dly(0.15 + c * 0.05)}>${g}</g>`;
    }
    b += cols;
    // contribution-graph name
    const gx = 450, gy = 66, gp = 15, GC = 52;
    const letters = [...cfg.name.toUpperCase()].slice(0, 8).filter((c) => F5[c]);
    const ncols = letters.length * 6 - 1;
    const off = Math.floor((GC - ncols) / 2);
    const lit = new Set();
    letters.forEach((ch, li) => F5[ch].split('|').forEach((row, r) => [...row].forEach((v, c) => { if (v === '1') lit.add(`${off + li * 6 + c},${r}`); })));
    const R = rng(hash32(cfg.username));
    let base = '', lits = '', clip = '';
    for (let c = 0; c < GC; c++) {
      let g = '';
      for (let r = 0; r < 7; r++) {
        const v = R(); const l = v < 0.62 ? 0 : v < 0.95 ? 1 : 2;
        base += sqr(gx + c * gp, gy + r * gp, 12, 'c' + l);
        if (lit.has(`${c},${r}`)) {
          g += sqr(gx + c * gp, gy + r * gp, 12, 'c3');
          clip += `<rect x="${gx + c * gp}" y="${gy + r * gp}" width="12" height="12"/>`;
        }
      }
      if (g) lits += `<g class="pop" ${dly(0.8 + (c - off) * 0.07)}>${g}</g>`;
    }
    const gw = GC * gp;
    b += base + lits;
    b += `<defs><clipPath id="nm">${clip}</clipPath><linearGradient id="sw"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".65"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>`;
    b += `<g clip-path="url(#nm)"><rect class="sweep" x="${gx - 100}" y="${gy - 4}" width="100" height="${7 * gp + 8}" fill="url(#sw)"/></g>`;
    b += txt(gx, 238, cfg.fullName, { size: 34, weight: 700, fill: th.text, cls: 'fade', delay: 2.2 });
    b += txt(gx, 282, cfg.role, { size: 22, weight: 700, fill: sq[3], cls: 'fade', delay: 2.5 });
    b += txt(gx, 320, cfg.tagline, { size: 17, fill: th.muted, cls: 'fade', delay: 2.8 });
    b += txt(gx, 352, cfg.location, { size: 17, fill: th.muted, cls: 'fade', delay: 3.1 });
    const css = `.sweep{animation-name:sweep;animation-timing-function:linear}@keyframes sweep{0%,24%{opacity:0;transform:translateX(0)}28%{opacity:1}68%{opacity:1}72%,100%{opacity:0;transform:translateX(${gw + 100}px)}}`;
    return { w, h, T: 14, body: b, css, label: `${cfg.fullName}, ${cfg.role}` };
  };
}

function buildAbout() {
  return (th) => {
    const w = 1280, rowH = 60, y0 = 112, n = cfg.about.length, h = y0 + n * rowH + 8;
    let b = title(th, 40, 52, 'git log --graph --oneline');
    const lx = 62;
    b += `<rect class="grow" x="${lx - 1.5}" y="${y0 - 6}" width="3" height="${(n - 1) * rowH + 12}" rx="1.5" fill="${th.sq[2]}" style="animation-delay:.5s"/>`;
    cfg.about.forEach((it, i) => {
      const y = y0 + i * rowH; const d = 0.7 + i * 0.6;
      b += `<circle class="pop" cx="${lx}" cy="${y}" r="7" fill="${i === 0 ? th.sq[3] : th.sq[2]}" ${dly(d)}/>`;
      b += txt(100, y + 7, hex7(it.msg), { size: 20, fill: th.sq[3], cls: 'fade', delay: d });
      if (i === 0) {
        b += `<rect class="fade" x="244" y="${y - 15}" width="176" height="30" rx="6" fill="none" stroke="${th.sq[3]}" ${dly(d)}/>`;
        b += txt(332, y + 6, '(HEAD -> main)', { size: 17, weight: 700, fill: th.sq[3], anchor: 'middle', cls: 'fade', delay: d });
      }
      b += txt(444, y + 7, it.msg, { size: 20, fill: th.text, cls: 'fade', delay: d + 0.1 });
      b += txt(w - 40, y + 7, it.date, { size: 17, fill: th.muted, anchor: 'end', cls: 'fade', delay: d + 0.1 });
    });
    return { w, h, T: 12, body: b, label: 'About me as a git log' };
  };
}

function buildStack() {
  return (th) => {
    const w = 1280, per = 8, rows = Math.ceil(cfg.stack.length / per), h = 92 + rows * 126 + 14;
    let b = title(th, 40, 52, 'ls ./stack');
    cfg.stack.forEach((it, i) => {
      const r = Math.floor(i / per), c = i % per;
      const x = 40 + c * 150, y = 84 + r * 126, d = 0.3 + i * 0.12;
      let g = `<rect x="${x}" y="${y}" width="138" height="112" rx="12" fill="${th.bg}" stroke="${th.border}" stroke-width="1.5"/>`;
      g += `<rect x="${x}" y="${y}" width="138" height="112" rx="12" fill="${th.sq[0]}" opacity=".55"/>`;
      const ic = findIcon(it);
      if (ic) g += `<g transform="translate(${x + 49} ${y + 18}) scale(1.75)"><path d="${ic.path}" fill="${th.sq[3]}"/></g>`;
      else g += txt(x + 69, y + 62, it.name.replace(/[^A-Za-z0-9#+]/g, '').slice(0, 2), { size: 34, weight: 700, fill: th.sq[3], anchor: 'middle' });
      g += txt(x + 69, y + 98, it.name, { size: 14, weight: 700, fill: th.text, anchor: 'middle' });
      b += `<g class="flip" ${dly(d)}>${g}</g>`;
    });
    return { w, h, T: 12, body: b, label: 'Tech stack' };
  };
}

function buildStats() {
  return (th) => {
    const w = 630, h = 340, s = data.stats;
    const items = [['commits', s.commits], ['PRs', s.prs], ['issues', s.issues], ['stars', s.stars], ['repos', s.repos]];
    let b = title(th, 28, 42, 'git stats') + sampleTag(th, w);
    const base = 272, bh = 15, gap = 3;
    items.forEach(([label, v], i) => {
      const cx = 28 + 56 + i * 112 - 28 + 28;
      const x = 28 + i * 118 + 12;
      const n = v <= 0 ? 0 : Math.max(1, Math.min(10, Math.round((Math.log10(v + 1) / Math.log10(5000)) * 10)));
      for (let k = 0; k < n; k++) {
        const lvl = 1 + Math.min(3, Math.floor((k * 4) / 10));
        b += `<rect class="drop c${lvl}" x="${x}" y="${base - (k + 1) * (bh + gap)}" width="70" height="${bh}" rx="3" ${dly(0.3 + i * 0.35 + k * 0.1)}/>`;
      }
      const top = base - n * (bh + gap) - 10;
      b += txt(x + 35, top, fmt(v), { size: 20, weight: 700, fill: th.text, anchor: 'middle', cls: 'fade', delay: 0.3 + i * 0.35 + n * 0.1 });
      b += txt(x + 35, base + 26, label, { size: 14, fill: th.muted, anchor: 'middle' });
    });
    b += txt(28, h - 16, 'commits: last 12 months  |  log scale', { size: 11, fill: th.muted });
    return { w, h, T: 12, body: b, label: 'GitHub stats' };
  };
}

function buildLanguages() {
  return (th) => {
    const w = 630, h = 340;
    const all = data.languages.filter((l) => l.size > 0);
    const total = all.reduce((a, l) => a + l.size, 0) || 1;
    const top = all.slice(0, 4);
    const rest = all.slice(4).reduce((a, l) => a + l.size, 0);
    const parts = top.map((l) => ({ name: l.name, v: l.size / total, cls: '' }));
    if (rest > 0) parts.push({ name: 'Other', v: rest / total, cls: '' });
    const cls = ['c4', 'c3', 'c2', 'c1', 'c0'];
    parts.forEach((p, i) => { p.cls = p.name === 'Other' ? 'c0' : cls[i]; p.sq = Math.floor(p.v * 100); p.frac = p.v * 100 - p.sq; });
    let left = 100 - parts.reduce((a, p) => a + p.sq, 0);
    [...parts].sort((a, b) => b.frac - a.frac).forEach((p) => { if (left > 0) { p.sq++; left--; } });
    let b = title(th, 28, 42, 'git languages') + sampleTag(th, w);
    let i = 0;
    for (const p of parts) for (let k = 0; k < p.sq && i < 100; k++, i++) {
      const r = Math.floor(i / 10), c = i % 10;
      b += sqr(30 + c * 25, 72 + r * 25, 21, p.cls + ' pop', dly(0.3 + i * 0.03));
    }
    parts.forEach((p, j) => {
      const y = 104 + j * 40;
      b += `<g class="fade" ${dly(0.8 + j * 0.3)}>` + sqr(318, y - 14, 18, p.cls) + txt(348, y + 1, p.name, { size: 17, weight: 700, fill: th.text }) + txt(w - 28, y + 1, Math.round(p.v * 100) + '%', { size: 17, fill: th.muted, anchor: 'end' }) + '</g>';
    });
    b += txt(318, h - 16, 'each square = 1% of your code', { size: 11, fill: th.muted });
    return { w, h, T: 12, body: b, label: 'Languages' };
  };
}

function computeStreaks(cells) {
  let best = { len: 0, s: 0, e: -1 }, run = 0, rs = 0;
  cells.forEach((c, i) => {
    if (c.count > 0) { if (run === 0) rs = i; run++; if (run > best.len) best = { len: run, s: rs, e: i }; } else run = 0;
  });
  let i = cells.length - 1;
  if (i >= 0 && cells[i].count === 0) i--;
  let end = i, len = 0;
  while (i >= 0 && cells[i].count > 0) { len++; i--; }
  return { best, cur: { len, s: i + 1, e: end } };
}

function buildStreak() {
  return (th) => {
    const w = 1280, h = 290;
    const gx = 40, gy = 76, p = 17;
    const cells = [];
    data.calendar.weeks.forEach((wk, wi) => wk.contributionDays.forEach((d) => cells.push({ wi, x: gx + wi * p, y: gy + d.weekday * p, count: d.contributionCount, date: d.date })));
    const pos = cells.map((c) => c.count).filter((c) => c > 0).sort((a, b) => a - b);
    const q1 = pos[Math.floor(pos.length * 0.33)] ?? 1, q2 = pos[Math.floor(pos.length * 0.66)] ?? 2;
    const lvl = (c) => (c === 0 ? 0 : c <= q1 ? 1 : c <= q2 ? 2 : 3);
    let b = title(th, 40, 46, 'git streak') + sampleTag(th, w);
    const byWeek = {};
    cells.forEach((c) => { (byWeek[c.wi] ||= []).push(sqr(c.x, c.y, 14, 'c' + lvl(c.count))); });
    Object.keys(byWeek).forEach((wi) => { b += `<g class="fade" ${dly(0.2 + wi * 0.04)}>${byWeek[wi].join('')}</g>`; });
    const { best, cur } = computeStreaks(cells);
    const step = best.len > 0 ? Math.min(0.12, 3.6 / best.len) : 0;
    for (let i = best.s; i <= best.e && best.len > 0; i++) b += sqr(cells[i].x, cells[i].y, 14, 'c4 pop', dly(2.6 + (i - best.s) * step));
    // legend
    const ly = gy + 7 * p + 14;
    b += txt(gx, ly + 12, 'Less', { size: 12, fill: th.muted });
    for (let k = 0; k < 4; k++) b += sqr(gx + 44 + k * 17, ly, 14, 'c' + k);
    b += txt(gx + 44 + 4 * 17 + 6, ly + 12, 'More', { size: 12, fill: th.muted });
    b += sqr(gx + 200, ly, 14, 'c4');
    b += txt(gx + 222, ly + 12, 'Longest streak', { size: 12, fill: th.muted });
    const range = (s) => (s.len > 0 ? `${fmtDate(cells[s.s].date)} - ${fmtDate(cells[s.e].date)}` : 'no streak right now');
    const col = [['' + data.calendar.totalContributions, 'Total contributions', 'Last 12 months'], ['' + cur.len + (cur.len === 1 ? ' day' : ' days'), 'Current streak', range(cur)], ['' + best.len + (best.len === 1 ? ' day' : ' days'), 'Longest streak', range(best)]];
    col.forEach((c, i) => {
      const y = 76 + i * 66;
      b += txt(990, y + 26, c[0], { size: 30, weight: 700, fill: i === 2 ? th.sq[3] : th.text, cls: 'fade', delay: 0.5 + i * 0.4 });
      b += txt(990, y + 46, c[1], { size: 14, weight: 700, fill: th.text, cls: 'fade', delay: 0.5 + i * 0.4 });
      b += txt(990, y + 62, c[2], { size: 12, fill: th.muted, cls: 'fade', delay: 0.5 + i * 0.4 });
    });
    return { w, h, T: 14, body: b, label: 'Contribution streak' };
  };
}

function buildProjectsTitle() {
  return (th) => {
    const w = 1280, h = 76;
    const b = title(th, 40, 46, 'ls ~/projects') + txt(w - 40, 46, cfg.projects.length + ' repositories', { size: 16, fill: th.muted, anchor: 'end' });
    return { w, h, T: 12, body: b, label: 'Projects' };
  };
}

function buildProject(p) {
  return (th) => {
    const w = 630, h = 170;
    const meta = data.repos?.[p.repo] || {};
    const desc = p.description || meta.description || '';
    const lang = p.language || meta.language || '';
    let b = `<g class="fade" ${dly(0.2)}>` + txt(28, 46, p.repo, { size: 22, weight: 700, fill: th.text }) + '</g>';
    wrap(desc || 'Open the repository on GitHub.', 54, 2).forEach((l, i) => { b += txt(28, 80 + i * 22, l, { size: 15, fill: th.muted, cls: 'fade', delay: 0.5 }); });
    let x = 28;
    if (lang) {
      b += `<circle class="pop" cx="${x + 6}" cy="139" r="6" fill="${th.sq[3]}" ${dly(0.8)}/>` + txt(x + 20, 144, lang, { size: 14, fill: th.text, cls: 'fade', delay: 0.8 });
      x += 20 + lang.length * 8.4 + 22;
    }
    (p.tags || []).slice(0, 3).forEach((t, i) => {
      const pw = t.length * 7.4 + 22;
      b += `<g class="fade" ${dly(1 + i * 0.2)}><rect x="${n1(x)}" y="123" width="${n1(pw)}" height="26" rx="13" fill="none" stroke="${th.border}" stroke-width="1.5"/>` + txt(x + pw / 2, 140, t, { size: 12, fill: th.muted, anchor: 'middle' }) + '</g>';
      x += pw + 8;
    });
    const R = rng(hash32(p.repo));
    for (let i = 0; i < 7; i++) b += sqr(w - 28 - (7 - i) * 16, 24, 12, 'c' + (R() < 0.25 ? 1 : R() < 0.5 ? 2 : R() < 0.8 ? 3 : 4) + ' pop', dly(0.4 + i * 0.1));
    return { w, h, T: 12, body: b, label: `Project ${p.repo}` };
  };
}

function buildLink(l) {
  return (th) => {
    const w = 300, h = 84;
    let b = `<g class="pop" ${dly(0.2)}>` + linkIcon(l.kind, 24, 28, 28, th.sq[3]) + '</g>';
    b += txt(70, 40, l.label, { size: 19, weight: 700, fill: th.text, cls: 'fade', delay: 0.4 });
    b += txt(70, 62, l.sub, { size: l.sub.length > 22 ? 11 : 13, fill: th.muted, cls: 'fade', delay: 0.5 });
    return { w, h, T: 12, body: b, label: l.label };
  };
}

function buildFooter() {
  return (th) => {
    const w = 1280, h = 124;
    let b = typed(40, 44, '$', { size: 22, weight: 700, fill: th.sq[3] }, 0.2, 0.05);
    b += typed(40 + 2 * 13.2, 44, 'git push origin main', { size: 22, fill: th.text }, 0.4, 0.07);
    const n = 48, pw = 1200 / n;
    for (let i = 0; i < n; i++) b += sqr(40 + i * pw, 62, 18, 'c' + (1 + Math.min(3, Math.floor((i * 4) / n))) + ' pop', dly(1.9 + i * 0.045));
    b += txt(40, 108, 'Everything up-to-date', { size: 20, weight: 700, fill: th.sq[3], cls: 'fade', delay: 4.4 });
    return { w, h, T: 12, body: b, label: 'git push origin main: everything up-to-date' };
  };
}

/* ---------- run ---------- */
const grid = await loadGrid();
await emit('header', buildHeader(grid));
await emit('about', buildAbout());
await emit('stack', buildStack());
await emit('stats', buildStats());
await emit('languages', buildLanguages());
await emit('streak', buildStreak());
await emit('projects', buildProjectsTitle());
for (const p of cfg.projects) await emit('project-' + p.repo, buildProject(p));
for (const l of cfg.links) await emit('link-' + l.kind, buildLink(l));
await emit('footer', buildFooter());

/* ---------- README ---------- */
const pic = (name, alt, width) => `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><img src="profile/cards/${name}-light.svg" alt="${esc(alt)}" width="${width}"></picture>`;
const label = (name) => outputs.find((o) => o.name === name).label;
let md = '';
const row = (items) => (md += `<p align="center">\n${items.join('\n')}\n</p>\n\n`);
row([pic('header', label('header'), '100%')]);
row([pic('about', label('about'), '100%')]);
row([pic('stack', label('stack'), '100%')]);
row([pic('stats', label('stats'), '49%'), pic('languages', label('languages'), '49%')]);
row([pic('streak', label('streak'), '100%')]);
row([pic('projects', label('projects'), '100%')]);
for (let i = 0; i < cfg.projects.length; i += 2) {
  row(cfg.projects.slice(i, i + 2).map((p) => `<a href="https://github.com/${cfg.username}/${p.repo}">${pic('project-' + p.repo, `Project ${p.repo}`, '49%')}</a>`));
}
row(cfg.links.map((l) => `<a href="${l.url}">${pic('link-' + l.kind, l.label, '23%')}</a>`));
row([pic('footer', label('footer'), '100%')]);
fs.writeFileSync(path.join(ROOT, 'README.md'), md.trimEnd() + '\n');
console.log(`Rendered ${outputs.length} cards x2 themes${isSample ? ' (sample data)' : ''}.`);
