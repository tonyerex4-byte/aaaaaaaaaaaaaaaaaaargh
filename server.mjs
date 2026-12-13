import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(process.env.DIST_DIR || path.join(root, 'dist'));
const backendUrl = process.env.BACKEND_URL?.replace(/\/$/, '');
const port = Number(process.env.PORT || 3000);
const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

function isBackendRequest(pathname) {
  return pathname === '/upload' || pathname.startsWith('/auth/') || pathname === '/auth' || pathname.startsWith('/api/') || pathname === '/api';
}

async function proxyRequest(req, res) {
  if (!backendUrl) {
    res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Backend is not configured. Set BACKEND_URL.' }));
    return;
  }

  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (['connection', 'host', 'transfer-encoding'].includes(name) || value === undefined) continue;
    headers.set(name, Array.isArray(value) ? value.join(', ') : value);
  }

  const hasBody = !['GET', 'HEAD'].includes(req.method || 'GET');
  const upstream = await fetch(`${backendUrl}${req.url}`, {
    method: req.method,
    headers,
    body: hasBody ? req : undefined,
    ...(hasBody ? { duplex: 'half' } : {}),
  });

  res.writeHead(upstream.status, Object.fromEntries(upstream.headers));
  if (req.method === 'HEAD' || !upstream.body) {
    res.end();
    return;
  }
  await pipeline(Readable.fromWeb(upstream.body), res);
}

async function serveFile(req, res, pathname) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400).end('Bad Request');
    return;
  }

  const candidate = path.resolve(dist, `.${decodedPath}`);
  if (candidate !== dist && !candidate.startsWith(`${dist}${path.sep}`)) {
    res.writeHead(403).end('Forbidden');
    return;
  }

  let filePath = candidate;
  let fileStat;
  try {
    fileStat = await stat(filePath);
    if (fileStat.isDirectory()) {
      filePath = path.join(filePath, 'index.html');
      fileStat = await stat(filePath);
    }
  } catch {
    if (path.extname(decodedPath)) {
      res.writeHead(404).end('Not Found');
      return;
    }
    filePath = path.join(dist, 'index.html');
    try {
      fileStat = await stat(filePath);
    } catch {
      res.writeHead(503).end('Build output not found. Run the build before starting the server.');
      return;
    }
  }

  if (!fileStat.isFile()) {
    res.writeHead(404).end('Not Found');
    return;
  }

  const headers = {
    'Content-Length': fileStat.size,
    'Content-Type': mimeTypes[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': filePath.endsWith('index.html') ? 'no-cache' : 'public, max-age=3600',
  };
  res.writeHead(200, headers);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  res.end(await readFile(filePath));
}

createServer(async (req, res) => {
  const requestUrl = new URL(req.url || '/', 'http://localhost');
  try {
    if (isBackendRequest(requestUrl.pathname)) {
      await proxyRequest(req, res);
      return;
    }
    await serveFile(req, res, requestUrl.pathname);
  } catch (error) {
    if (res.headersSent) {
      res.destroy(error);
      return;
    }
    res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Backend request failed.' }));
  }
}).listen(port, '0.0.0.0', () => {
  console.log(`R3X server listening on port ${port}`);
});