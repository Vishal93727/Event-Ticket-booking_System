const { createRemoteJWKSet, jwtVerify, SignJWT } = require('jose');
const { randomBytes, scrypt: scryptCallback, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');

const scrypt = promisify(scryptCallback);

async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const derived = await scrypt(password, salt, 64);
  return `${salt}:${derived.toString('hex')}`;
}

async function verifyPassword(password, storedHash) {
  if (typeof storedHash !== 'string') return false;
  const [salt, hash] = storedHash.split(':');
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = await scrypt(password, salt, expected.length);
  return expected.length > 0 && timingSafeEqual(expected, actual);
}

const defaultIssuer = 'http://localhost:9090/realms/event-ticket-platform';

function createTokenVerifier(issuer = process.env.KEYCLOAK_ISSUER || defaultIssuer) {
  const jwks = createRemoteJWKSet(new URL(`${issuer}/protocol/openid-connect/certs`));
  return async (token) => {
    const { payload } = await jwtVerify(token, jwks, { issuer });
    return payload;
  };
}

function rolesFor(user) {
  const realmRoles = user.realm_access?.roles || [];
  const clientRoles = Object.values(user.resource_access || {})
    .flatMap((resource) => resource.roles || []);
  return new Set([...realmRoles, ...clientRoles]);
}

function createAuthentication({ pool, verifyToken = createTokenVerifier() }) {
  return async (req, res, next) => {
    const [scheme, token] = (req.get('authorization') || '').split(' ');
    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    let claims;
    try {
      claims = await verifyToken(token);
    } catch (_error) {
      return res.status(401).json({ error: 'Invalid access token' });
    }

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(claims.sub || '')) {
      return res.status(401).json({ error: 'Invalid user identity' });
    }

    try {
      const name = claims.preferred_username || claims.name || claims.email || claims.sub;
      const email = claims.email || `${claims.sub}@invalid.local`;
      await pool.query(
        `INSERT INTO users (id, name, email, created_at, updated_at)
         VALUES ($1, $2, $3, now(), now())
         ON CONFLICT (id) DO UPDATE
         SET name = EXCLUDED.name, email = EXCLUDED.email, updated_at = now()`,
        [claims.sub, name, email],
      );
      req.user = { id: claims.sub, roles: rolesFor(claims) };
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

function requireRole(role) {
  return (req, res, next) => {
    if (!req.user?.roles.has(role)) {
      return res.status(403).json({ error: `${role} role required` });
    }
    return next();
  };
}

function createLocalTokenVerifier(secret = process.env.AUTH_SECRET || 'devtiro-local-development-secret') {
  const key = new TextEncoder().encode(secret);
  return async (token) => {
    const { payload } = await jwtVerify(token, key, { algorithms: ['HS256'] });
    return payload;
  };
}

async function createLocalToken({ id, name, email, role }, secret = process.env.AUTH_SECRET || 'devtiro-local-development-secret') {
  const key = new TextEncoder().encode(secret);
  const roles = (Array.isArray(role) ? role : [role]).flatMap((value) => [value, value.replace(/^ROLE_/, '')]);
  return new SignJWT({
    preferred_username: name,
    email,
    realm_access: { roles: [...new Set(roles)] },
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(id)
    .setIssuer('devtiro-local')
    .setIssuedAt()
    .setExpirationTime('12h')
    .sign(key);
}

module.exports = { createAuthentication, createTokenVerifier, createLocalTokenVerifier, createLocalToken, requireRole, hashPassword, verifyPassword };