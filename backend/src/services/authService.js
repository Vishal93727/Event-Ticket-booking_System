const { hashPassword, verifyPassword } = require('../auth/password');
const { signToken, verifyToken } = require('../auth/token');
const { badRequest, conflict, unauthorized } = require('../errors');

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const publicUser = ({ passwordHash, ...rest }) => rest;

function authService({ users, clock, secret, adminEmails }) {
  const admins = new Set(adminEmails.map((e) => e.toLowerCase()));

  return {
    register({ name, email, password } = {}) {
      if (typeof name !== 'string' || !name.trim()) throw badRequest('Name is required');
      if (typeof email !== 'string' || !EMAIL.test(email.trim())) throw badRequest('A valid email is required');
      if (typeof password !== 'string' || password.length < 8) throw badRequest('Password must be at least 8 characters');
      const normalised = email.trim().toLowerCase();
      if (users.findByEmail(normalised)) throw conflict('Email is already registered');
      return publicUser(users.insert({
        name: name.trim(), email: normalised, passwordHash: hashPassword(password),
        role: admins.has(normalised) ? 'admin' : 'user', createdAt: clock().toISOString(),
      }));
    },

    login({ email, password } = {}) {
      const user = typeof email === 'string' ? users.findByEmail(email.trim().toLowerCase()) : null;
      if (!user || typeof password !== 'string' || !verifyPassword(password, user.passwordHash)) {
        throw unauthorized('Invalid email or password');
      }
      const token = signToken({ sub: user.id, role: user.role }, secret, { now: clock() });
      return { token, user: publicUser(user) };
    },

    /** Resolves a bearer token to the current user (re-read so deleted users lose access). */
    authenticate(token) {
      const payload = verifyToken(token, secret, { now: clock() });
      const user = users.findById(payload.sub);
      if (!user) throw unauthorized('User no longer exists');
      return publicUser(user);
    },
  };
}

module.exports = { authService };
