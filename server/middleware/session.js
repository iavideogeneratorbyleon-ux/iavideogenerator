const { createHmac, timingSafeEqual } = require('node:crypto');
const User = require('../models/User');
const { AUTH_SESSION, PLAN_POLICIES } = require('../config/globals');

function createSession(config, secret, users, now = Date.now) {
  const { cookieName, maxAgeSeconds, secure, sameSite, allowedOrigins } = config;
  if (!secret || Buffer.byteLength(secret) < 32 ||
      !Number.isSafeInteger(maxAgeSeconds) || maxAgeSeconds <= 0 || maxAgeSeconds > 86400 ||
      !['lax', 'strict', 'none'].includes(sameSite) || (sameSite === 'none' && !secure) ||
      !allowedOrigins.length || allowedOrigins.some((origin) => {
        try {
          const url = new URL(origin);
          return url.origin !== origin || !(secure ? ['https:'] : ['https:', 'http:']).includes(url.protocol);
        } catch {
          return true;
        }
      })) {
    throw new Error('Invalid authentication session configuration');
  }

  const options = { httpOnly: true, secure, sameSite, path: '/' };
  const supportsOrigin = (origin) => allowedOrigins.includes(origin);
  const sign = (body) => createHmac('sha256', secret).update(body).digest('base64url');

  function profile(user) {
    const plan = user.plan === 'lite' ? 'pay_per_video' : user.plan;
    return {
      id: String(user._id),
      name: user.name,
      email: user.email,
      plan: Object.hasOwn(PLAN_POLICIES, plan) ? plan : 'free_trial',
      credits: user.credits
    };
  }

  function issue(res, user) {
    const body = Buffer.from(JSON.stringify({
      sub: String(user._id),
      exp: Math.floor(now() / 1000) + maxAgeSeconds
    })).toString('base64url');
    res.set('Cache-Control', 'no-store');
    res.cookie(cookieName, `${body}.${sign(body)}`, { ...options, maxAge: maxAgeSeconds * 1000 });
  }

  function subject(header = '') {
    const cookies = header.split(';').map((part) => part.trim())
      .filter((part) => part.startsWith(`${cookieName}=`));
    if (cookies.length !== 1) return null;
    const [body, signature, extra] = cookies[0].slice(cookieName.length + 1).split('.');
    if (!body || body.length > 512 || !signature || extra !== undefined) return null;
    const expected = Buffer.from(sign(body));
    const actual = Buffer.from(signature);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
    try {
      const { sub, exp } = JSON.parse(Buffer.from(body, 'base64url').toString());
      return /^[a-f0-9]{24}$/i.test(sub) && Number.isSafeInteger(exp) &&
        exp > Math.floor(now() / 1000) ? sub : null;
    } catch {
      return null;
    }
  }

  function csrf(req, res, next) {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || supportsOrigin(req.get('Origin'))) {
      return next();
    }
    return res.status(403).json({ code: 'ORIGIN_NOT_ALLOWED' });
  }

  async function requireSession(req, res, next) {
    res.set('Cache-Control', 'no-store');
    const id = subject(req.headers.cookie);
    const user = id ? await users.findById(id) : null;
    if (!user) return res.status(401).json({ code: 'SESSION_REQUIRED' });
    req.account = user;
    req.identity = profile(user);
    return next();
  }

  function logout(_req, res) {
    res.set('Cache-Control', 'no-store');
    res.clearCookie(cookieName, options).status(204).end();
  }

  return { issue, profile, requireSession, csrf, logout, supportsOrigin };
}

let session;
function getSession() {
  return session ??= createSession(AUTH_SESSION, process.env.AUTH_SESSION_SECRET, User);
}

module.exports = { createSession, getSession };
