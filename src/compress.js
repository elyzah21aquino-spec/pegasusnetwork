import zlib from 'node:zlib';

const COMPRESSIBLE = /^(?:text\/|application\/(?:json|javascript|xml|manifest\+json)|image\/svg\+xml)/i;
const NO_BODY_STATUS = new Set([101, 204, 205, 304]);

function preferredEncoding(header) {
  const value = String(header || '');
  if (/\bbr\b/.test(value)) return 'br';
  if (/\bgzip\b/.test(value)) return 'gzip';
  return null;
}

function appendVary(res) {
  const current = res.getHeader('Vary');
  if (!current) {
    res.setHeader('Vary', 'Accept-Encoding');
    return;
  }
  const text = Array.isArray(current) ? current.join(', ') : String(current);
  if (!/accept-encoding/i.test(text)) res.setHeader('Vary', `${text}, Accept-Encoding`);
}

function toBuffer(chunk, encoding) {
  if (Buffer.isBuffer(chunk)) return chunk;
  if (chunk instanceof Uint8Array) return Buffer.from(chunk);
  return Buffer.from(String(chunk), typeof encoding === 'string' ? encoding : 'utf8');
}

function compressBody(buffer, encoding) {
  return encoding === 'br' ? zlib.brotliCompressSync(buffer) : zlib.gzipSync(buffer);
}

export function compression({ threshold = 1024 } = {}) {
  return function compressionMiddleware(req, res, next) {
    const encoding = req.method === 'HEAD' ? null : preferredEncoding(req.headers['accept-encoding']);
    if (!encoding) return next();
    appendVary(res);

    const originalWrite = res.write;
    const originalEnd = res.end;
    let chunks = [];

    res.write = function write(chunk, encodingArg, callback) {
      const encodingName = typeof encodingArg === 'string' ? encodingArg : undefined;
      const done = typeof encodingArg === 'function' ? encodingArg : callback;
      if (chunk != null) chunks.push(toBuffer(chunk, encodingName));
      if (typeof done === 'function') process.nextTick(done);
      return true;
    };

    res.end = function end(chunk, encodingArg, callback) {
      const encodingName = typeof encodingArg === 'string' ? encodingArg : undefined;
      const done = typeof encodingArg === 'function' ? encodingArg : callback;
      if (chunk != null && typeof chunk !== 'function') chunks.push(toBuffer(chunk, encodingName));

      const body = chunks.length ? Buffer.concat(chunks) : Buffer.alloc(0);
      chunks = [];
      res.write = originalWrite;
      res.end = originalEnd;

      const contentType = String(res.getHeader('Content-Type') || '');
      const cacheControl = String(res.getHeader('Cache-Control') || '');
      const alreadyEncoded = Boolean(res.getHeader('Content-Encoding'));
      const eligible =
        !NO_BODY_STATUS.has(res.statusCode) &&
        !alreadyEncoded &&
        !/no-transform/i.test(cacheControl) &&
        !res.getHeader('Content-Range') &&
        COMPRESSIBLE.test(contentType) &&
        body.length >= threshold;

      if (!eligible) {
        if (body.length) originalWrite.call(res, body);
        return originalEnd.call(res, done);
      }

      let compressed;
      try {
        compressed = compressBody(body, encoding);
      } catch {
        originalWrite.call(res, body);
        return originalEnd.call(res, done);
      }
      res.removeHeader('Content-Length');
      res.setHeader('Content-Encoding', encoding);
      res.setHeader('Content-Length', compressed.length);
      return originalEnd.call(res, compressed, done);
    };

    next();
  };
}
