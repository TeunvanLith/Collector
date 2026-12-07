import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readStatus, demoStatus } from './status.js';

const assets = new Map([
 ['/', ['index.html', 'text/html; charset=utf-8']],
 ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
 ['/style.css', ['style.css', 'text/css; charset=utf-8']]
]);
export function parsePort(value = '3100') {
 if (!/^\d{1,5}$/.test(String(value)) || Number(value) < 1 || Number(value) > 65535)
  throw new Error('COLLECTOR_UI_PORT moet 1 t/m 65535 zijn.');
 return Number(value);
}
export async function startServer({ directory, port = 3100, demo = false }) {
 const staticFiles = new Map();
 for (const [route, [file, type]] of assets) staticFiles.set(route, { type, body: await readFile(new URL('../public/'+file, import.meta.url)) });
 const server = createServer({ maxHeaderSize: 8192 }, async (req, res) => {
  const authority = '127.0.0.1:' + server.address().port;
  const hosts = new Set([authority, 'localhost:' + server.address().port]);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  // Loopback binding plus Host/Origin checks also reject DNS rebinding and cross-origin reads.
  if (!hosts.has(req.headers.host) || (req.headers.origin && ![...hosts].some(h => req.headers.origin === 'http://'+h)) ||
      req.headers['sec-fetch-site'] === 'cross-site') { res.writeHead(403); res.end(); return; }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET, HEAD' }); res.end(); return; }
  try {
   if (req.url === '/api/status' || req.url === '/healthz') {
    const status = demo ? demoStatus() : await readStatus(directory);
    const healthy = !status.stale && status.state === 'active';
    res.writeHead(req.url === '/healthz' && !healthy ? 503 : 200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(req.method === 'HEAD' ? undefined : JSON.stringify(status)); return;
   }
   const asset = staticFiles.get(req.url);
   if (!asset) { res.writeHead(404); res.end(); return; }
   res.writeHead(200, { 'Content-Type': asset.type });
   res.end(req.method === 'HEAD' ? undefined : asset.body);
  } catch { res.writeHead(500); res.end('Status tijdelijk niet beschikbaar.'); }
 });
 server.requestTimeout = 5000; server.headersTimeout = 5000; server.keepAliveTimeout = 5000;
 await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
 return server;
}

