const { test } = require('node:test');
const assert = require('node:assert/strict');
const { signToken, verifyToken } = require('../../src/ticketnest-legacy/auth/token');

const SECRET = 'test-secret';
const NOW = new Date('2030-01-01T00:00:00Z');

test('a signed token verifies and returns its payload', () => {
  const token = signToken({ sub: 7, role: 'user' }, SECRET, { now: NOW, ttlSeconds: 60 });
  const payload = verifyToken(token, SECRET, { now: NOW });
  assert.equal(payload.sub, 7);
  assert.equal(payload.role, 'user');
});

test('a token signed with another secret is rejected', () => {
  const token = signToken({ sub: 1 }, 'other', { now: NOW, ttlSeconds: 60 });
  assert.throws(() => verifyToken(token, SECRET, { now: NOW }), { status: 401 });
});

test('a tampered payload is rejected', () => {
  const [h, , s] = signToken({ sub: 1, role: 'user' }, SECRET, { now: NOW, ttlSeconds: 60 }).split('.');
  const forged = Buffer.from(JSON.stringify({ sub: 1, role: 'admin' })).toString('base64url');
  assert.throws(() => verifyToken(`${h}.${forged}.${s}`, SECRET, { now: NOW }), { status: 401 });
});

test('an expired token is rejected', () => {
  const token = signToken({ sub: 1 }, SECRET, { now: NOW, ttlSeconds: 60 });
  const later = new Date(NOW.getTime() + 61_000);
  assert.throws(() => verifyToken(token, SECRET, { now: later }), { status: 401, message: /expired/i });
});

test('malformed input is rejected', () => {
  assert.throws(() => verifyToken('not-a-token', SECRET, { now: NOW }), { status: 401 });
});
