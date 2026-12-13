const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildServices } = require('./helpers');

const creds = { name: 'Asha', email: 'asha@example.com', password: 'password123' };

test('register creates a user with role "user" and returns no password hash', () => {
  const { auth } = buildServices();
  const user = auth.register(creds);
  assert.equal(user.email, 'asha@example.com');
  assert.equal(user.role, 'user');
  assert.equal(user.passwordHash, undefined);
});

test('emails are normalised and must be unique', () => {
  const { auth } = buildServices();
  auth.register(creds);
  assert.throws(() => auth.register({ ...creds, email: 'ASHA@Example.com' }), { status: 409 });
});

test('register validates name, email and password length', () => {
  const { auth } = buildServices();
  assert.throws(() => auth.register({ ...creds, name: ' ' }), { status: 400 });
  assert.throws(() => auth.register({ ...creds, email: 'nope' }), { status: 400 });
  assert.throws(() => auth.register({ ...creds, password: 'short' }), { status: 400 });
});

test('configured admin emails register as admin', () => {
  const { auth } = buildServices();
  assert.equal(auth.register({ ...creds, email: 'admin@example.com' }).role, 'admin');
});

test('login returns a token that authenticates back to the same user', () => {
  const { auth } = buildServices();
  const user = auth.register(creds);
  const { token, user: loggedIn } = auth.login({ email: creds.email, password: creds.password });
  assert.equal(loggedIn.id, user.id);
  assert.equal(auth.authenticate(token).id, user.id);
});

test('login fails with the same error for a bad password or unknown email', () => {
  const { auth } = buildServices();
  auth.register(creds);
  assert.throws(() => auth.login({ email: creds.email, password: 'nope-nope' }), { status: 401 });
  assert.throws(() => auth.login({ email: 'ghost@example.com', password: 'password123' }), { status: 401, message: 'Invalid email or password' });
});
