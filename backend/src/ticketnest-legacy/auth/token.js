const crypto = require('node:crypto');
const { unauthorized } = require('../errors');

const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
const hmac = (data, secret) => crypto.createHmac('sha256', secret).update(data).digest('base64url');

/** Signs a compact HS256 JWT. `now` is injectable so tests control the clock. */
function signToken(payload, secret, { now = new Date(), ttlSeconds = 3600 } = {}) {
  const iat = Math.floor(now.getTime() / 1000);
  const body = b64({ ...payload, iat, exp: iat + ttlSeconds });
  const head = b64({ alg: 'HS256', typ: 'JWT' });
  return `${head}.${body}.${hmac(`${head}.${body}`, secret)}`;
}

/** Verifies signature and expiry; throws a 401 AppError on any problem. */
function verifyToken(token, secret, { now = new Date() } = {}) {
  const parts = typeof token === 'string' ? token.split('.') : [];
  if (parts.length !== 3) throw unauthorized('Malformed token');
  const [head, body, sig] = parts;
  const expected = Buffer.from(hmac(`${head}.${body}`, secret));
  const actual = Buffer.from(sig);
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
    throw unauthorized('Invalid token signature');
  }
  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString());
  } catch {
    throw unauthorized('Malformed token');
  }
  if (payload.exp <= Math.floor(now.getTime() / 1000)) throw unauthorized('Token expired');
  return payload;
}

module.exports = { signToken, verifyToken };
