'use strict';
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const JWT_SECRET = process.env.JWT_SECRET || 'gratitude-universe-dev-secret';
if (!process.env.JWT_SECRET) {
  console.warn('⚠️  JWT_SECRET not set — using an insecure dev secret. Set it in .env for production.');
}

const signToken = (user) =>
  jwt.sign({ id: String(user._id), username: user.username }, JWT_SECRET, { expiresIn: '30d' });

const hashPassword = (pw) => bcrypt.hash(pw, 10);
const verifyPassword = (pw, hash) => bcrypt.compare(pw, hash);

const GUEST_RE = /^[a-zA-Z0-9-]{8,64}$/;

/**
 * Attaches identity to every request:
 *   req.user      — mongoose/plain user doc when a valid JWT is sent
 *   req.guestId   — stable anonymous id from the x-guest-id header
 *   req.identity  — "u:<userId>" or "g:<guestId>" (ownership key)
 */
function attachIdentity(store) {
  return async (req, res, next) => {
    try {
      const header = req.headers.authorization || '';
      if (header.startsWith('Bearer ')) {
        const payload = jwt.verify(header.slice(7), JWT_SECRET);
        const user = await store.findUserById(payload.id);
        if (user) {
          req.user = user;
          req.identity = `u:${String(user._id)}`;
        }
      }
      const guest = req.headers['x-guest-id'];
      if (!req.identity && typeof guest === 'string' && GUEST_RE.test(guest)) {
        req.guestId = guest;
        req.identity = `g:${guest}`;
      }
      next();
    } catch {
      // Invalid/expired token → continue as guest; protected routes will reject.
      next();
    }
  };
}

function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please sign in to continue' });
  next();
}

function requireIdentity(req, res, next) {
  if (!req.identity) return res.status(400).json({ error: 'Missing identity (send guest id or sign in)' });
  next();
}

/** Very small in-memory rate limiter: max N requests per minute per identity/ip. */
function rateLimit({ max = 30, windowMs = 60000 } = {}) {
  const hits = new Map();
  setInterval(() => {
    const nowTs = Date.now();
    for (const [k, v] of hits) if (v.reset < nowTs) hits.delete(k);
  }, windowMs).unref?.();

  return (req, res, next) => {
    const key = req.identity || req.ip || 'anon';
    const nowTs = Date.now();
    let entry = hits.get(key);
    if (!entry || entry.reset < nowTs) {
      entry = { count: 0, reset: nowTs + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      return res.status(429).json({ error: 'Slow down a little ✨ — try again in a minute.' });
    }
    next();
  };
}

module.exports = { signToken, hashPassword, verifyPassword, attachIdentity, requireAuth, requireIdentity, rateLimit };
