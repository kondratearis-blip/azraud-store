// Приёмник данных из вкладки Instagram (встроенный браузер) — только для подготовки материалов, на сайт не идёт.
// Вкладка Instagram переходит на http://localhost:8811/#<json>; страница отправляет JSON сюда,
// сервер сохраняет его в raw/instagram-*.json и скачивает фото (imgs) и видео (video) в raw/media/<код>/.
// Запуск: node scripts/receive.mjs
import { createServer } from 'node:http';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const rawDir = join(root, 'raw');
const port = Number(process.env.PORT) || 8831;

const page = `<!doctype html><meta charset="utf-8"><title>Приёмник</title>
<body style="background:#0b0e14;color:#dfe6f3;font:16px system-ui;padding:24px">
<pre id="out">Отправляю…</pre>
<script>
(async () => {
  const out = document.getElementById('out');
  const data = decodeURIComponent(location.hash.slice(1));
  history.replaceState(null, '', location.pathname);
  if (!data) { out.textContent = 'Пусто'; return; }
  const response = await fetch('/save', { method: 'POST', body: data });
  out.textContent = await response.text();
  window.__done = out.textContent;
})();
</script>`;

/** Скачивает файл; при ошибке возвращает текст ошибки, а не роняет приёмник */
async function download(url, file) {
  try {
    const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://www.instagram.com/' } });
    if (!response.ok) return `HTTP ${response.status}`;
    const buffer = Buffer.from(await response.arrayBuffer());
    await writeFile(file, buffer);
    return `${Math.round(buffer.length / 1024)} КБ`;
  } catch (error) {
    return `ошибка: ${error.message}`;
  }
}

createServer(async (request, response) => {
  if (request.method === 'GET') {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(page);
    return;
  }
  if (request.method === 'POST' && request.url === '/save') {
    let body = '';
    for await (const chunk of request) body += chunk;
    const report = [];
    try {
      const data = JSON.parse(body);
      await mkdir(join(rawDir, 'media'), { recursive: true });
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      // кадры роликов приходят как data:-ссылки — в журнал JSON их не пишем, только пометку
      const shortData = JSON.stringify(data, (key, value) => (typeof value === 'string' && value.startsWith('data:') ? 'data:…' : value), 2);
      await writeFile(join(rawDir, `instagram-${stamp}.json`), shortData);
      for (const [code, entry] of Object.entries(data)) {
        const folder = join(rawDir, 'media', code.replace(/[^\w-]/g, '_'));
        await mkdir(folder, { recursive: true });
        if (entry.cap) await writeFile(join(folder, 'caption.txt'), entry.cap);
        const images = entry.imgs || [];
        for (let index = 0; index < images.length; index++) {
          // names — свои имена файлов (кадры одного ролика приходят несколькими партиями)
          const name = entry.names?.[index] || `${String(index + 1).padStart(2, '0')}.jpg`;
          report.push(`${code}/${name}: ${await download(images[index], join(folder, name))}`);
        }
        if (entry.video) report.push(`${code}/video.mp4: ${await download(entry.video, join(folder, 'video.mp4'))}`);
      }
    } catch (error) {
      report.push(`Ошибка: ${error.message}`);
    }
    console.log(report.join('\n'));
    response.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }).end(report.join('\n'));
    return;
  }
  response.writeHead(404).end();
}).listen(port, () => console.log(`Приёмник: http://localhost:${port}/`));
