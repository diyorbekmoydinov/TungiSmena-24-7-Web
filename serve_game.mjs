import http from 'http';
import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.join(__dirname, 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.gltf': 'model/gltf+json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.bin': 'application/octet-stream',
  '.hdr': 'application/octet-stream',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav'
};

if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
  console.error('XATO: dist/index.html topilmadi.');
  process.exit(1);
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  let safeRel = decodeURIComponent(urlPath === '/' ? '/index.html' : urlPath);
  safeRel = path.normalize(safeRel).replace(/^(\.\.(\/|\\|$))+/, '');
  const filePath = path.join(DIST_DIR, safeRel);

  if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Topilmadi');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': 'no-cache'
  });
  fs.createReadStream(filePath).pipe(res);
});

const noOpen = process.argv.includes('--no-open');
const requestedPort = Number(process.env.PORT || 4174);

function startListening(port) {
  server.listen(port, '127.0.0.1', () => {
    const addr = server.address();
    const actualPort = typeof addr === 'object' && addr ? addr.port : port;
    const gameUrl = `http://127.0.0.1:${actualPort}/`;
    console.log('====================================================');
    console.log('  TUNGI SMENA: 24/7 (v3.0) — ISHGA TUSHDI!');
    console.log(`  Manzil: ${gameUrl}`);
    console.log("  O'yinni tugatganingizdan so'ng ushbu oynani yoping.");
    console.log('====================================================');
    if (!noOpen) exec(`start "" "${gameUrl}"`);
  });
}

server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') startListening(0);
  else {
    console.error('Server xatosi:', err);
    process.exit(1);
  }
});

startListening(requestedPort);
