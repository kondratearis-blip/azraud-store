// Студийные фото из постов магазина → WebP для сайта (две ширины: основная и маленькая для карточек).
// Источники — raw/media (скачаны из Instagram scripts/receive.mjs), на хостинг не идут.
// Нужен ffmpeg: /Users/arisboss/tools/ffmpeg/.../bin/ffmpeg.exe (путь ниже) или ffmpeg в PATH.
// Запуск: node scripts/prep-photos.mjs [id ...]
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'assets', 'img', 'items');
const localFfmpeg = '/Users/arisboss/tools/ffmpeg/ffmpeg-9.0.2-full_build/bin/ffmpeg.exe';
const ffmpeg = existsSync(localFfmpeg) ? localFfmpeg : 'ffmpeg';

// id → файл в raw/media; crop — ffmpeg crop=w:h:x:y (необязательно)
const PHOTOS = {
  'olimpiyka-grey-front': 'p_DeEI00KEeF9/01.jpg',
  'olimpiyka-grey-pockets': 'p_DeEI00KEeF9/02.jpg',
  'olimpiyka-navy-back': 'p_DeEI00KEeF9/03.jpg',
  'olimpiyka-grey-street': 'p_DeEI00KEeF9/04.jpg',
  'olimpiyka-black': 'p_DeEI00KEeF9/05.jpg',
  'olimpiyka-graphite': 'p_DeEI00KEeF9/06.jpg',
  'olimpiyka-grey-full': 'p_DeEI00KEeF9/07.jpg',
  'olimpiyka-grey-bag': 'p_DeEI00KEeF9/09.jpg',
  'olimpiyka-colors': 'p_DeEI00KEeF9/10.jpg',
  'giretex-black-hood': 'p_Dd4LxUwgq8Z/01.jpg',
  'giretex-black-close': 'p_Dd4LxUwgq8Z/02.jpg',
  'giretex-light': 'p_Dd4LxUwgq8Z/04.jpg',
  'giretex-light-back': 'p_Dd4LxUwgq8Z/05.jpg',
  'giretex-detail-hood': 'p_Dd4LxUwgq8Z/06.jpg',
  'giretex-detail-cuff': 'p_Dd4LxUwgq8Z/07.jpg',
  'harrington-beige': 'p_Dd4KqK7AgBz/01.jpg',
  'harrington-black-flat': 'p_Dd4KqK7AgBz/02.jpg',
  'harrington-brown-flat': 'p_Dd4KqK7AgBz/03.jpg',
  'harrington-beige-back': 'p_Dd4KqK7AgBz/04.jpg',
  'harrington-beige-open': 'p_Dd4KqK7AgBz/05.jpg',
  'harrington-beige-zip': 'p_Dd4KqK7AgBz/06.jpg',
  'harrington-details': 'p_Dd4KqK7AgBz/07.jpg',
  'collar-brown-down': 'p_Dd4JzPdAmih/01.jpg',
  'collar-brown': 'p_Dd4JzPdAmih/02.jpg',
  'collar-black-back': 'p_Dd4JzPdAmih/03.jpg',
  'collar-black': 'p_Dd4JzPdAmih/04.jpg',
  'collar-black-full': 'p_Dd4JzPdAmih/05.jpg',
  'collar-brown-side': 'p_Dd4JzPdAmih/06.jpg',
  'collar-brown-full': 'p_Dd4JzPdAmih/07.jpg',
  'collar-details': 'p_Dd4JzPdAmih/08.jpg',
};

const only = process.argv.slice(2);
mkdirSync(out, { recursive: true });
for (const [id, source] of Object.entries(PHOTOS)) {
  if (only.length && !only.includes(id)) continue;
  const input = join(root, 'raw', 'media', source);
  for (const [suffix, width, quality] of [['', 1400, 82], ['-s', 700, 78]]) {
    const result = spawnSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', input,
      '-vf', `scale='min(${width},iw)':-2:flags=lanczos`, '-c:v', 'libwebp', '-quality', String(quality), '-compression_level', '6',
      join(out, `${id}${suffix}.webp`)], { encoding: 'utf8' });
    if (result.status !== 0) { console.error(`${id}${suffix}: ${result.stderr}`); process.exitCode = 1; }
  }
  console.log(`${id} ← ${source}`);
}
