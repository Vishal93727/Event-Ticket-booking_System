const { test } = require('node:test');
const assert = require('node:assert/strict');
const { hashPassword, verifyPassword } = require('../../src/ticketnest-legacy/auth/password');

test('hash is not the plain password and verifies correctly', () => {
  const hash = hashPassword('s3cret-pass');
  assert.notEqual(hash, 's3cret-pass');
  assert.equal(verifyPassword('s3cret-pass', hash), true);
  assert.equal(verifyPassword('wrong', hash), false);
});

test('the same password hashes differently each time (salted)', () => {
  assert.notEqual(hashPassword('abc12345'), hashPassword('abc12345'));
});
