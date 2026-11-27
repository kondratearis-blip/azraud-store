// Локальный сервер для просмотра сайта (ES-модули не работают через file://, поэтому нужен http).
// Раздаёт корень проекта, кроме служебных папок (raw, scripts, specs, .specify, .claude) — их на хостинг тоже не кладём.
// Только встроенные модули Node. Запуск: node scripts/serve.mjs  (порт — переменная PORT, по умолчанию 8812)
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(join(dirname(fileURLToPath(import.meta.url)), '..'));
const port = Number(process.env.PORT) || 8830;
const HIDDEN = ['raw', 'scripts', 'specs', '.specify', '.claude', 'node_modules'];

const mimeTypes = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.xml': 'application/xml; charset=utf-8', '.mp4': 'video/mp4',
};

async function resolveFile(pathname) {
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { return null; }
  if (decoded.includes('\0')) return null;
  const first = decoded.split('/').filter(Boolean)[0]?.toLowerCase();
  if (first && HIDDEN.includes(first)) return null;
  const base = normalize(join(root, decoded));
  if (base !== root && !base.startsWith(root + sep)) return null;
  for (const candidate of [base, join(base, 'index.html')]) {
    const info = await stat(candidate).catch(() => null);
    if (info?.isFile()) return candidate;
  }
  return null;
}

createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://localhost');
    const file = await resolveFile(url.pathname);
    if (!file) {
      const notFound = await readFile(join(root, '404.html')).catch(() => 'Не найдено');
      response.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }).end(notFound);
      return;
    }
    const body = await readFile(file);
    response.writeHead(200, {
      'Content-Type': mimeTypes[extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(body);
  } catch (error) {
    if (!response.headersSent) response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Ошибка сервера');
    console.error(error);
  }
}).listen(port, () => console.log(`AZRAUD STORE: http://localhost:${port}/`));
