// Шрифты сайта (SIL OFL 1.1, с кириллицей), кладутся в проект — без чужого CDN:
//   Jost (заголовки и текст, геометрический гротеск) → 'AZ Sans'
//   Cormorant Garamond курсив (акценты в заголовках) → 'AZ Serif'
//   Unbounded (огромное название, заголовки v3) → 'AZ Wide'
// Берёт с Google Fonts только подмножества cyrillic и latin, пишет assets/fonts/*.woff2 и assets/css/fonts.css.
// Запуск: node scripts/fetch-fonts.mjs
import { mkdir, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const fontsDir = join(root, 'assets', 'fonts');
const cssFile = join(root, 'assets', 'css', 'fonts.css');
await mkdir(fontsDir, { recursive: true });

// Chrome-заголовок: иначе Google отдаёт TTF вместо woff2
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
const families = [
  { alias: 'AZ Sans', slug: 'sans', query: 'Jost:wght@300..700' },
  { alias: 'AZ Serif', slug: 'serif-italic', query: 'Cormorant+Garamond:ital,wght@1,400..600' },
  // v3 (2026-10-21): широкий гротеск для огромного названия и заголовков — в духе breaking.store
  { alias: 'AZ Wide', slug: 'wide', query: 'Unbounded:wght@200..900' },
];
const WANTED = ['cyrillic', 'latin'];

let css = '/* Шрифты под SIL Open Font License 1.1: Jost, Cormorant Garamond, Unbounded. Собрано scripts/fetch-fonts.mjs */\n';
for (const family of families) {
  const response = await fetch(`https://fonts.googleapis.com/css2?family=${family.query}&display=swap`, { headers: { 'User-Agent': UA } });
  if (!response.ok) throw new Error(`${family.query}: HTTP ${response.status}`);
  const text = await response.text();
  // блоки вида /* cyrillic */ @font-face { ... }
  const blocks = [...text.matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*@font-face\s*{([^}]+)}/g)];
  for (const [, subset, body] of blocks) {
    if (!WANTED.includes(subset)) continue;
    const url = /src:\s*url\(([^)]+)\)/.exec(body)[1];
    const file = `${family.slug}-${subset}.woff2`;
    const font = Buffer.from(await (await fetch(url, { headers: { 'User-Agent': UA } })).arrayBuffer());
    await writeFile(join(fontsDir, file), font);
    const pick = (name) => (new RegExp(`${name}:\\s*([^;]+);`).exec(body) || [])[1];
    css += `@font-face{font-family:'${family.alias}';font-style:${pick('font-style') || 'normal'};font-weight:${pick('font-weight')};font-display:swap;src:url(../fonts/${file}) format('woff2');unicode-range:${pick('unicode-range')}}\n`;
    console.log(`${family.alias} / ${subset}: ${file} ${Math.round(font.length / 1024)} КБ`);
  }
}
await writeFile(cssFile, css);
console.log(`→ ${cssFile}`);
