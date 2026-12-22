import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createSign } from 'node:crypto';

const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(process.env.DIST_DIR || path.join(root, 'dist'));
const backendUrl = process.env.BACKEND_URL?.replace(/\/$/, '');
const port = Number(process.env.PORT || 3000);
const MAX_MEDIA_REQUEST_BYTES = 16 * 1024;
const MAX_MEDIA_PROMPT_LENGTH = 2000;
const MAX_CHAT_REQUEST_BYTES = 16 * 1024;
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

async function generateVertexImage(prompt) {
  const project = process.env.GOOGLE_CLOUD_PROJECT;
  const location = process.env.GOOGLE_CLOUD_LOCATION || 'us-central1';
  const model = process.env.VERTEX_IMAGE_MODEL || 'imagen-4.0-generate-001';

  if (!project) {
    throw Object.assign(new Error('Set GOOGLE_CLOUD_PROJECT for Vertex AI image generation.'), { statusCode: 503 });
  }

  const token = await getGoogleAccessToken();
  const endpoint = `https://${location}-aiplatform.googleapis.com/v1/projects/${encodeURIComponent(project)}/locations/${encodeURIComponent(location)}/publishers/google/models/${encodeURIComponent(model)}:predict`;
  const upstream = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json; charset=utf-8',
    },
    body: JSON.stringify({
      instances: [{ prompt }],
      parameters: { sampleCount: 1 },
    }),
  });

  const json = await upstream.json().catch(() => ({}));
  if (!upstream.ok) {
    throw Object.assign(
      new Error(json.error?.message || `Vertex AI image generation failed (${upstream.status})`),
      { statusCode: upstream.status }
    );
  }

  const prediction = json.predictions?.[0];
  const base64 = prediction?.bytesBase64Encoded;
  if (!base64) throw new Error('Vertex AI returned no image');

  const mimeType = prediction.mimeType || 'image/png';
  return {
    url: `data:${mimeType};base64,${base64}`,
    type: 'image',
    provider: 'vertex-imagen',
  };
}

async function getGoogleAccessToken() {
  if (process.env.GOOGLE_ACCESS_TOKEN) return process.env.GOOGLE_ACCESS_TOKEN;

  const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (!credentialsPath) {
    throw Object.assign(
      new Error('Set GOOGLE_ACCESS_TOKEN or GOOGLE_APPLICATION_CREDENTIALS for Vertex AI.'),
      { statusCode: 503 }
    );
  }

  const credentials = JSON.parse(await readFile(credentialsPath, 'utf8'));
  if (credentials.type !== 'service_account' || !credentials.client_email || !credentials.private_key) {
    throw new Error('GOOGLE_APPLICATION_CREDENTIALS must point to a Google service-account JSON key.');
  }

  const now = Math.floor(Date.now() / 1000);
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const header = encode({ alg: 'RS256', typ: 'JWT', kid: credentials.private_key_id });
  const payload = encode({
    iss: credentials.client_email,
    scope: 'https://www.googleapis.com/auth/cloud-platform',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  });
  const unsigned = `${header}.${payload}`;
  const signer = createSign('RSA-SHA256');
  signer.update(unsigned);
  const signature = signer.sign(credentials.private_key, 'base64url');

  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${signature}`,
    }),
  });
  const tokenJson = await tokenResponse.json().catch(() => ({}));
  if (!tokenResponse.ok || !tokenJson.access_token) {
    throw new Error(tokenJson.error_description || tokenJson.error || 'Google OAuth token exchange failed');
  }
  return tokenJson.access_token;
}

async function handleChat(req, res) {
  const declaredLength = Number(req.headers['content-length'] || 0);
  if (declaredLength > MAX_CHAT_REQUEST_BYTES) {
    req.resume();
    res.writeHead(413, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ message: 'Chat request is too large.' }));
    return;
  }

  let body = '';
  let bodyBytes = 0;
  let oversized = false;
  for await (const chunk of req) {
    bodyBytes += chunk.length;
    if (bodyBytes > MAX_CHAT_REQUEST_BYTES) {
      oversized = true;
      body = '';
      continue;
    }
    if (!oversized) body += chunk;
  }
  if (oversized) {
    res.writeHead(413, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ message: 'Chat request is too large.' }));
    return;
  }

  let payload;
  try {
    payload = JSON.parse(body || '{}');
  } catch {
    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ message: 'Invalid JSON request.' }));
    return;
  }

  const { message, history = [] } = payload;
  if (typeof message !== 'string' || !message.trim()) {
    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ message: 'A message is required.' }));
    return;
  }

  const reply = localChatReply(message.trim(), history);
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify({ data: { reply, provider: 'local' } }));
}

function localChatReply(message, history) {
  const lower = message.toLowerCase();
  if (lower.includes('hi') || lower.includes('hello') || lower.includes('hey')) {
    return "Hello! I'm R3X running in local mode. No AI backend is configured, so I can echo your messages and let you test the chat. Connect a backend to get real AI responses.";
  } else if (lower.includes('your name') || lower.includes('who are you')) {
    return "I'm R3X, your AI companion. I'm currently running in local (offline) mode because no backend is connected.";
  } else {
    return `You said: "${message}". I'm running in local mode without an AI backend, so I can't generate a real response yet. Connect a backend to chat with R3X for real.`;
  }
}

createServer(async (req, res) => {
  const requestUrl = new URL(req.url || '/', 'http://localhost');
  try {
    if (req.method === 'POST' && requestUrl.pathname === '/api/generateMedia') {
      const declaredLength = Number(req.headers['content-length'] || 0);
      if (declaredLength > MAX_MEDIA_REQUEST_BYTES) {
        req.resume();
        res.writeHead(413, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ message: 'Image generation request is too large.' }));
        return;
      }

      let body = '';
      let bodyBytes = 0;
      let oversized = false;
      for await (const chunk of req) {
        bodyBytes += chunk.length;
        if (bodyBytes > MAX_MEDIA_REQUEST_BYTES) {
          oversized = true;
          body = '';
          continue;
        }
        if (!oversized) body += chunk;
      }
      if (oversized) {
        res.writeHead(413, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ message: 'Image generation request is too large.' }));
        return;
      }

      let payload;
      try {
        payload = JSON.parse(body || '{}');
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ message: 'Invalid JSON request.' }));
        return;
      }

      if (payload.type !== 'image' || typeof payload.prompt !== 'string' || !payload.prompt.trim()) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ message: 'An image prompt is required.' }));
        return;
      }
      if (payload.prompt.trim().length > MAX_MEDIA_PROMPT_LENGTH) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ message: `Image prompts must be ${MAX_MEDIA_PROMPT_LENGTH} characters or fewer.` }));
        return;
      }

      try {
        const asset = await generateVertexImage(payload.prompt.trim());
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(asset));
      } catch (error) {
        const status = error.statusCode || 500;
        res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ message: error.message || 'Vertex AI image generation failed.' }));
      }
      return;
    }

    if (req.method === 'POST' && requestUrl.pathname === '/api/chat') {
      await handleChat(req, res);
      return;
    }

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