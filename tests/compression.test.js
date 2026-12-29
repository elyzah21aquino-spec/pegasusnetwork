import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import zlib from 'node:zlib';
import { compression } from '../src/compress.js';

function startServer(handler) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => compression()(req, res, () => handler(req, res)));
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

function request(port, { method = 'GET', path: requestPath = '/', headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: requestPath, headers }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on('error', reject);
    req.end();
  });
}

const bigText = 'PEGASUSPVP rules and records. '.repeat(200);

function textHandler(req, res) {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.end(bigText);
}

test('compresses text responses with brotli when the client prefers it', async () => {
  const { server, port } = await startServer(textHandler);
  try {
    const response = await request(port, { headers: { 'Accept-Encoding': 'gzip, deflate, br' } });
    assert.equal(response.headers['content-encoding'], 'br');
    assert.match(response.headers.vary, /Accept-Encoding/i);
    assert.ok(response.body.length < bigText.length);
    assert.equal(zlib.brotliDecompressSync(response.body).toString('utf8'), bigText);
    assert.equal(Number(response.headers['content-length']), response.body.length);
  } finally {
    server.close();
  }
});

test('falls back to gzip and leaves identity clients untouched', async () => {
  const { server, port } = await startServer(textHandler);
  try {
    const gzip = await request(port, { headers: { 'Accept-Encoding': 'gzip' } });
    assert.equal(gzip.headers['content-encoding'], 'gzip');
    assert.equal(zlib.gunzipSync(gzip.body).toString('utf8'), bigText);
    const plain = await request(port);
    assert.equal(plain.headers['content-encoding'], undefined);
    assert.equal(plain.body.toString('utf8'), bigText);
  } finally {
    server.close();
  }
});

test('skips small, non-compressible, HEAD, and no-transform responses', async () => {
  const { server, port } = await startServer((req, res) => {
    if (req.url === '/image') {
      res.setHeader('Content-Type', 'image/webp');
      res.end(Buffer.alloc(4096, 7));
      return;
    }
    if (req.url === '/small') {
      res.setHeader('Content-Type', 'text/plain');
      res.end('tiny');
      return;
    }
    if (req.url === '/no-transform') {
      res.setHeader('Content-Type', 'text/plain');
      res.setHeader('Cache-Control', 'public, no-transform');
      res.end(bigText);
      return;
    }
    res.setHeader('Content-Type', 'text/plain');
    res.end(bigText);
  });
  try {
    const headers = { 'Accept-Encoding': 'gzip, br' };
    const image = await request(port, { path: '/image', headers });
    assert.equal(image.headers['content-encoding'], undefined);
    assert.equal(image.body.length, 4096);
    const small = await request(port, { path: '/small', headers });
    assert.equal(small.headers['content-encoding'], undefined);
    assert.equal(small.body.toString('utf8'), 'tiny');
    const noTransform = await request(port, { path: '/no-transform', headers });
    assert.equal(noTransform.headers['content-encoding'], undefined);
    assert.equal(noTransform.body.toString('utf8'), bigText);
    const head = await request(port, { method: 'HEAD', headers });
    assert.equal(head.headers['content-encoding'], undefined);
  } finally {
    server.close();
  }
});

test('compresses streamed write() chunks the same as a single end()', async () => {
  const { server, port } = await startServer((req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.write('{"items":[');
    res.write(bigText);
    res.end(']}');
  });
  try {
    const response = await request(port, { headers: { 'Accept-Encoding': 'gzip' } });
    assert.equal(response.headers['content-encoding'], 'gzip');
    assert.equal(zlib.gunzipSync(response.body).toString('utf8'), `{"items":[${bigText}]}`);
  } finally {
    server.close();
  }
});
