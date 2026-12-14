const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.csv': 'text/csv; charset=utf-8',
};

const HIDDEN_FILES = new Set([
  'server.py',
  'app.py',
  'index.js',
  'package.json',
  'package-lock.json',
  'requirements.txt',
  'start.bat',
]);

function getPort(defaultPort = 8000) {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    if (args[i].startsWith('--port=')) {
      const val = args[i].split('=', 2)[1];
      if (/^\d+$/.test(val)) return parseInt(val, 10);
    } else if (args[i] === '--port' && i + 1 < args.length) {
      const val = args[i + 1];
      if (/^\d+$/.test(val)) return parseInt(val, 10);
    }
  }

  for (const envName of ['SERVER_PORT', 'PORT', 'APP_PORT']) {
    const val = (process.env[envName] || '').trim();
    if (/^\d+$/.test(val)) return parseInt(val, 10);
  }

  return defaultPort;
}

function safeJoin(baseDir, subPath) {
  const cleaned = subPath.replace(/^[/\\]+/, '');
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, cleaned);
  if (
    resolvedTarget === resolvedBase ||
    resolvedTarget.startsWith(resolvedBase + path.sep)
  ) {
    return resolvedTarget;
  }
  return null;
}

function setCommonHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-cache, must-revalidate');
}

function sendFile(res, filePath, defaultMime = 'application/octet-stream', headOnly = false) {
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const mimeType = MIME_TYPES[ext] || defaultMime;

    setCommonHeaders(res);
    res.writeHead(200, {
      'Content-Type': mimeType,
      'Content-Length': stat.size,
    });

    if (headOnly) {
      res.end();
      return;
    }

    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      }
      res.end('Internal Server Error');
    });
    stream.pipe(res);
  });
}

function resolveRequestFile(decodedPath) {
  const relClean = decodedPath.replace(/^\/+/, '');
  if (HIDDEN_FILES.has(relClean)) {
    return { notFound: true };
  }

  if (decodedPath.startsWith('/photos/')) {
    const subpath = decodedPath.slice('/photos/'.length);
    const primary = safeJoin(path.join(ROOT_DIR, 'photos'), subpath);
    if (primary && fs.existsSync(primary) && fs.statSync(primary).isFile()) {
      return { filePath: primary, defaultMime: 'image/jpeg' };
    }
    const fallback = safeJoin(
      path.join(ROOT_DIR, 'KARTU OSIS KELAS X THN 2026-2027'),
      subpath
    );
    if (fallback && fs.existsSync(fallback) && fs.statSync(fallback).isFile()) {
      return { filePath: fallback, defaultMime: 'image/jpeg' };
    }
    return { notFound: true, message: `Photo not found: ${subpath}` };
  }

  if (decodedPath.startsWith('/dataqr/')) {
    const subpath = decodedPath.slice('/dataqr/'.length);
    const target = safeJoin(path.join(ROOT_DIR, 'dataqr'), subpath);
    if (target && fs.existsSync(target) && fs.statSync(target).isFile()) {
      return { filePath: target, defaultMime: 'image/png' };
    }
    return { notFound: true, message: `QR code not found: ${subpath}` };
  }

  let target = safeJoin(ROOT_DIR, decodedPath === '/' ? 'index.html' : decodedPath);
  if (!target) {
    return { notFound: true };
  }

  if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
    target = path.join(target, 'index.html');
  }

  if (fs.existsSync(target) && fs.statSync(target).isFile()) {
    return { filePath: target };
  }

  return { notFound: true };
}

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    setCommonHeaders(res);
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    setCommonHeaders(res);
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  let decodedPath = '/';
  try {
    const parsedUrl = new URL(req.url || '/', 'http://localhost');
    decodedPath = decodeURIComponent(parsedUrl.pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  const resolved = resolveRequestFile(decodedPath);
  if (resolved.notFound) {
    setCommonHeaders(res);
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(resolved.message || 'Not Found');
    return;
  }

  sendFile(res, resolved.filePath, resolved.defaultMime, req.method === 'HEAD');
});

const host = (process.env.HOST || '0.0.0.0').trim() || '0.0.0.0';
const port = getPort(8000);

server.listen(port, host, () => {
  const displayHost = host === '0.0.0.0' ? 'localhost' : host;
  console.log('============================================================');
  console.log('  SMKN CIPATUJAH - ID CARD STUDIO SERVER (Node.js)');
  console.log(`  Listening on : http://${host}:${port}`);
  console.log(`  Local URL    : http://${displayHost}:${port}`);
  console.log('  Tekan Ctrl+C untuk menghentikan server.');
  console.log('============================================================');
});

function shutdown(signalName) {
  console.log(`\nMenerima sinyal berhenti (${signalName}), menutup server...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
