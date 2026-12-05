// Kleiner lokaler Server (nur 127.0.0.1) zum Testen im Browser bzw. per Port-Weiterleitung auf dem Handy.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const port = Number(process.env.PORT || 4180), host = process.env.HOST || '127.0.0.1';
const typen = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
createServer(async (req, res) => {
  const pfad = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
  const datei = join(root, pfad || 'index.html');
  if (!datei.startsWith(root)) { res.writeHead(403); return res.end(); }
  try { const body = await readFile(datei); res.writeHead(200, { 'content-type': typen[extname(datei)] || 'application/octet-stream', 'cache-control': 'no-cache' }); res.end(body); }
  catch { res.writeHead(404); res.end('Nicht gefunden'); }
}).listen(port, host, () => console.log(`Coolermaster: http://${host}:${port}`));
