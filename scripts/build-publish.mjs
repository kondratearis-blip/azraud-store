// Собирает папку для хостинга (Netlify Drop и т. п.): только файлы, которые реально нужны сайту.
// Фото вещей берутся из assets/js/items.js и из index.html — лишние кадры и черновики в папку не попадают.
// Существующую папку не трогает: для новой версии — другое имя. Запуск: node scripts/build-publish.mjs [publish-2]
import { cp, mkdir, readFile, readdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const target = join(root, process.argv[2] || 'publish');
if (existsSync(target)) {
  console.error(`Папка ${target} уже есть — укажите другое имя: node scripts/build-publish.mjs publish-2`);
  process.exit(1);
}

const { ITEMS } = await import(pathToFileURL(join(root, 'assets', 'js', 'items.js')).href);
// картинки, на которые ссылаются страницы напрямую (фото героя и т. п.) — со всех страниц, не только с главной
const html = (await Promise.all(['index.html', 'link.html'].map((page) => readFile(join(root, page), 'utf8')))).join('\n');

const files = new Set(['index.html', 'link.html', '404.html', 'favicon.svg', 'robots.txt', 'sitemap.xml', 'assets/img/og.jpg']);
for (const folder of ['assets/css', 'assets/js', 'assets/fonts', 'assets/vendor', 'assets/video']) {
  for (const name of await readdir(join(root, folder))) files.add(`${folder}/${name}`);
}
for (const item of ITEMS) {
  for (const photo of item.photos) {
    files.add(`assets/img/items/${photo.src}.webp`);
    files.add(`assets/img/items/${photo.src}-s.webp`);
  }
}
for (const [path] of html.matchAll(/assets\/img\/[\w/.-]+\.(?:webp|jpg|png|svg)/g)) files.add(path);
// картинки из CSS (тату-узор фоном и т. п.): url(../img/…) в assets/css → assets/img/…
for (const name of await readdir(join(root, 'assets', 'css'))) {
  const css = await readFile(join(root, 'assets', 'css', name), 'utf8');
  for (const [, path] of css.matchAll(/url\(\s*['"]?\.\.\/img\/([\w/.-]+\.(?:webp|jpg|png|svg))['"]?\s*\)/g)) files.add(`assets/img/${path}`);
}

let bytes = 0;
for (const file of [...files].sort()) {
  const source = join(root, file);
  if (!existsSync(source)) { console.error(`нет файла: ${file}`); process.exitCode = 1; continue; }
  await mkdir(dirname(join(target, file)), { recursive: true });
  await cp(source, join(target, file));
  bytes += (await stat(source)).size;
}
console.log(`${files.size} файлов, ${(bytes / 1024 / 1024).toFixed(1)} МБ → ${target}`);
