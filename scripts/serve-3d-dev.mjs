#!/usr/bin/env node
/**
 * Local & LAN CORS static file server for `talktofit-3d-exercises/data`.
 *
 * Binds to `0.0.0.0` so both `http://localhost:8090` (desktop browser) and
 * `http://<your-lan-ip>:8090` (iPhone / Android on the same Wi-Fi via Capacitor
 * live reload) can fetch `catalog.json`, `clips/`, `rigs/`, `skins/`, and `equipment/`.
 *
 * Usage:
 *   npm run serve:3d-data
 *   node scripts/serve-3d-dev.mjs [/path/to/data] [port]
 */

import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const dataDir = path.resolve(process.argv[2] || '/tmp/talktofit-3d-exercises/data');
const port = Number(process.argv[3] || process.env.PORT || 8090);

if (!fs.existsSync(path.join(dataDir, 'catalog.json'))) {
  console.error(
    `[serve-3d-dev] Missing catalog.json in ${dataDir}.\n` +
      'Clone the dataset first:\n' +
      '  git clone --depth 1 https://github.com/cihataykas/talktofit-3d-exercises /tmp/talktofit-3d-exercises'
  );
  process.exit(1);
}

const MIME_TYPES = {
  '.json': 'application/json; charset=utf-8',
  '.bin': 'application/octet-stream',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
};

function getLanAddresses() {
  const nets = os.networkInterfaces();
  const urls = [];
  for (const entries of Object.values(nets)) {
    for (const net of entries ?? []) {
      if (net.family === 'IPv4' && !net.internal) {
        urls.push(`http://${net.address}:${port}`);
      }
    }
  }
  return urls;
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Accept, Range, Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405);
    res.end('Method Not Allowed');
    return;
  }

  const parsed = new URL(req.url || '/', `http://localhost:${port}`);
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(parsed.pathname);
  } catch {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }

  const candidate = path.resolve(dataDir, `.${decodedPath}`);
  if (candidate !== dataDir && !candidate.startsWith(`${dataDir}${path.sep}`)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(candidate, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }

    const ext = path.extname(candidate).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Content-Length': stats.size,
      'Cache-Control': 'public, max-age=3600',
    });

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    fs.createReadStream(candidate).pipe(res);
  });
});

server.listen(port, '0.0.0.0', () => {
  const lanUrls = getLanAddresses();
  console.log(`\n[serve-3d-dev] Serving ${dataDir}`);
  console.log(`  Local:   http://localhost:${port}`);
  for (const url of lanUrls) {
    console.log(`  Network: ${url}  (use for iPhone/Android Wi-Fi testing)`);
  }
  console.log(
    `\nRun FitWizard in another terminal:\n` +
      `  VITE_FEATURE_3D_EXERCISES=true VITE_EXERCISE_3D_BASE_URL=http://localhost:${port} npm run dev\n`
  );
});
