// Растровые плитки тату-узора: SVG-плитка (pattern-light/-dark.svg, 1000×1000) отрисовывается в headless Chrome
// на холсте нужного размера с globalAlpha = рекомендованной непрозрачности (как групповая непрозрачность:
// перекрытия линий не темнеют вдвое) и сохраняется в WebP. Нужен запущенный сервер проекта.
// Запуск: node scripts/gen-tattoo-tiles.mjs http://localhost:8830 assets/img/tattoo <quality 0..1> [--dry] [sizes=640,800,960,1280,1600,1920]
import { spawn } from 'node:child_process';
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const [origin = 'http://localhost:8830', outDir, quality = '0.9', ...rest] = process.argv.slice(2);
const dry = rest.includes('--dry');
const sizesArg = rest.find((value) => /^[\d,]+$/.test(value));
const sizes = (sizesArg || '640,800,960,1280,1600,1920').split(',').map(Number);
const variants = [
  { name: 'bg-on-dark', src: 'pattern-light.svg', alpha: 0.10 },
  { name: 'bg-on-light', src: 'pattern-dark.svg', alpha: 0.08 },
];

const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const profile = join(tmpdir(), `azraud-tiles-${process.pid}`);
const port = 9900 + Math.floor(Math.random() * 90);
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let socket, nextId = 0;
const pending = new Map();
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++nextId; pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params }));
});
try {
  let ws;
  for (let attempt = 0; attempt < 60 && !ws; attempt++) {
    try { ws = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((item) => item.type === 'page')?.webSocketDebuggerUrl; } catch { /* стартует */ }
    if (!ws) await sleep(200);
  }
  socket = new WebSocket(ws);
  await new Promise((resolve) => socket.addEventListener('open', resolve));
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) { const { resolve, reject } = pending.get(message.id); pending.delete(message.id); message.error ? reject(new Error(message.error.message)) : resolve(message.result); }
  });
  await send('Page.enable');
  await send('Page.navigate', { url: `${origin}/404.html` });
  await sleep(1500);
  if (!dry) mkdirSync(outDir, { recursive: true });
  for (const variant of variants) {
    for (const size of sizes) {
      const expression = `(async () => {
        const image = new Image(); image.src = '/assets/img/tattoo/${variant.src}'; await image.decode();
        const canvas = new OffscreenCanvas(${size}, ${size}); const context = canvas.getContext('2d');
        context.globalAlpha = ${variant.alpha}; context.drawImage(image, 0, 0, ${size}, ${size});
        const blob = await canvas.convertToBlob({ type: 'image/webp', quality: ${Number(quality)} });
        const bytes = new Uint8Array(await blob.arrayBuffer()); let text = '';
        for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        return btoa(text);
      })()`;
      const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      const buffer = Buffer.from(result.result.value, 'base64');
      const file = join(outDir || '.', `${variant.name}-${size}.webp`);
      if (dry) { console.log(`${variant.name}-${size}.webp`, buffer.length); continue; }
      if (existsSync(file)) { console.error('уже есть, не перезаписываю:', file); continue; }
      writeFileSync(file, buffer);
      console.log(file, buffer.length, 'байт');
    }
  }
} catch (error) { console.error('Ошибка:', error.message); process.exitCode = 1; }
finally { try { socket?.close(); } catch { /* закрыт */ } proc.kill(); }
