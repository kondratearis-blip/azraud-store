// Библиотеки анимации — в проект, без чужого CDN на сайте:
//   GSAP 3.13 + ScrollTrigger + Flip (бесплатная лицензия GSAP, коммерческое использование разрешено)
//   Lenis 1.1.20 — плавная прокрутка (MIT)
//   Matter.js 0.20.0 — физика падающих букв в подвале (MIT)
// Запуск: node scripts/fetch-vendor.mjs → assets/vendor/*
import { mkdir, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'assets', 'vendor');
await mkdir(dir, { recursive: true });

const FILES = {
  'gsap.min.js': 'https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/gsap.min.js',
  'ScrollTrigger.min.js': 'https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/ScrollTrigger.min.js',
  'Flip.min.js': 'https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/Flip.min.js',
  'lenis.min.js': 'https://cdn.jsdelivr.net/npm/lenis@1.1.20/dist/lenis.min.js',
  'matter.min.js': 'https://cdn.jsdelivr.net/npm/matter-js@0.20.0/build/matter.min.js',
};

for (const [name, url] of Object.entries(FILES)) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  const body = Buffer.from(await response.arrayBuffer());
  await writeFile(join(dir, name), body);
  console.log(`${name}: ${Math.round(body.length / 1024)} КБ`);
}
