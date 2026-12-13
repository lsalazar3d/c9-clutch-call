import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadScenarios } from './lib/scenarios.js';
import { Leaderboard } from './lib/leaderboard.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(ROOT, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
};

export function createServer({ board = new Leaderboard(), root = ROOT } = {}) {
  const send = (res, code, body, type = 'application/json; charset=utf-8') => {
    res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
  };
  const readBody = (req) => new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 10000) { reject(new Error('too large')); req.destroy(); } });
    req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
  const isLocal = (req) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress || '');

  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname === '/api/scenarios' && req.method === 'GET') {
        const { dataset, scenarios } = loadScenarios(root);
        return send(res, 200, { dataset, scenarios });
      }
      if (url.pathname === '/api/leaderboard' && req.method === 'GET') {
        const scope = url.searchParams.get('scope') === 'all' ? 'all' : 'today';
        return send(res, 200, { scope, rows: board.list(scope, 10) });
      }
      if (url.pathname === '/api/leaderboard' && req.method === 'DELETE') {
        if (!isLocal(req)) return send(res, 403, { error: 'localhost only' });
        board.clear();
        return send(res, 200, { ok: true });
      }
      if (url.pathname === '/api/score' && req.method === 'POST') {
        const out = board.add(await readBody(req));
        return send(res, 200, out);
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'method not allowed' });
      let rel = decodeURIComponent(url.pathname);
      if (rel === '/') rel = '/index.html';
      const file = path.normalize(path.join(PUBLIC, rel));
      if (!file.startsWith(PUBLIC + path.sep)) return send(res, 403, 'forbidden', 'text/plain');
      if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) return send(res, 404, 'not found', 'text/plain');
      return send(res, 200, fs.readFileSync(file), MIME[path.extname(file)] || 'application/octet-stream');
    } catch (e) {
      return send(res, 400, { error: String(e.message || e) });
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 8787;
  const { dataset } = loadScenarios(ROOT);
  createServer().listen(port, () => {
    console.log('C9 Clutch Call booth server -> http://localhost:' + port + '  (leaderboard screen: /board.html)');
    console.log('Data mode: ' + dataset.mode + ' (' + dataset.label + ')');
  });
}
