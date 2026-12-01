/**
 * UMA Kumbhaniya — Shared Security, CORS, Rate Limiting & VIP Token Auth
 */

const crypto = require('crypto');

const DEFAULT_ALLOWED_ORIGINS = [
  'https://umakumbhaniya.netlify.app',
  'http://localhost:3000',
  'http://localhost:8888',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:8888'
];

const NETLIFY_PREVIEW_REGEX = /^https:\/\/[a-z0-9-]+--umakumbhaniya\.netlify\.app$/i;

function getAllowedOrigins() {
  const extra = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  return [...new Set([...DEFAULT_ALLOWED_ORIGINS, ...extra])];
}

function isOriginAllowed(origin) {
  if (!origin) return true; // Same-origin or server-to-server requests without Origin header
  if (getAllowedOrigins().includes(origin)) return true;
  if (NETLIFY_PREVIEW_REGEX.test(origin)) return true;
  return false;
}

function getCorsHeaders(origin) {
  const headers = {
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Content-Type': 'application/json',
    'Vary': 'Origin',
    'X-Content-Type-Options': 'nosniff'
  };

  if (origin && isOriginAllowed(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }

  return headers;
}

function getClientIp(reqOrEvent) {
  const headers = reqOrEvent.headers || {};
  const forwarded = headers['x-nf-client-connection-ip']
    || headers['x-forwarded-for']
    || headers['X-Forwarded-For']
    || '';
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return reqOrEvent.socket?.remoteAddress || 'unknown';
}

// In-memory sliding window rate limiter with automatic cleanup
const rateBuckets = new Map();
let lastPruneTime = Date.now();

function pruneOldBuckets(now, maxWindowMs) {
  if (now - lastPruneTime < 60000) return;
  lastPruneTime = now;
  for (const [key, entry] of rateBuckets.entries()) {
    const fresh = entry.timestamps.filter(ts => (now - ts) < Math.max(entry.windowMs, maxWindowMs));
    if (fresh.length === 0) {
      rateBuckets.delete(key);
    } else {
      entry.timestamps = fresh;
    }
  }
}

function checkRateLimit(key, maxRequests, windowMs, recordOnPass = true) {
  const now = Date.now();
  pruneOldBuckets(now, windowMs);

  const existing = rateBuckets.get(key) || { timestamps: [], windowMs };
  const valid = existing.timestamps.filter(ts => (now - ts) < windowMs);

  if (valid.length >= maxRequests) {
    rateBuckets.set(key, { timestamps: valid, windowMs });
    const oldest = valid[0];
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  if (recordOnPass) {
    valid.push(now);
  }
  rateBuckets.set(key, { timestamps: valid, windowMs });
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - valid.length),
    retryAfterSec: 0
  };
}

function sha256Buffer(value) {
  return crypto.createHash('sha256').update(String(value), 'utf8').digest();
}

function getSigningSecret() {
  if (process.env.VIP_TOKEN_SECRET && process.env.VIP_TOKEN_SECRET.length >= 16) {
    return process.env.VIP_TOKEN_SECRET;
  }
  if (process.env.VIP_PASSCODE) {
    return crypto.createHash('sha256').update(`${process.env.VIP_PASSCODE}:uma-kumbhaniya-vip-v1`).digest('hex');
  }
  return null;
}

function isVipConfigured() {
  return Boolean(process.env.VIP_PASSCODE && process.env.VIP_PASSCODE.trim().length > 0);
}

function verifyPasscode(candidate) {
  const expected = process.env.VIP_PASSCODE;
  if (!expected || typeof candidate !== 'string' || !candidate.length) {
    return false;
  }
  return crypto.timingSafeEqual(sha256Buffer(candidate), sha256Buffer(expected));
}

function issueVipToken(ttlMs = 7 * 24 * 60 * 60 * 1000) {
  const secret = getSigningSecret();
  if (!secret) return null;
  const payload = {
    role: 'vip',
    exp: Date.now() + ttlMs
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyVipToken(token) {
  if (!token || typeof token !== 'string') return false;
  const secret = getSigningSecret();
  if (!secret) return false;

  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return false;

  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (parsed.role !== 'vip' || typeof parsed.exp !== 'number') return false;
    return parsed.exp > Date.now();
  } catch (err) {
    console.warn('[Security] Invalid VIP token payload:', err.message);
    return false;
  }
}

function extractVipToken(headers = {}, body = {}) {
  const authHeader = headers.authorization || headers.Authorization || '';
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (typeof body.vipToken === 'string' && body.vipToken.trim()) {
    return body.vipToken.trim();
  }
  return '';
}

function validateChatPayload(body) {
  if (!body || typeof body !== 'object') {
    return { valid: false, error: 'Invalid request payload.' };
  }

  const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';
  if (!rawMessage) {
    return { valid: false, error: 'Message is required.' };
  }
  if (rawMessage.length > 500) {
    return { valid: false, error: 'Message must be 500 characters or fewer.' };
  }

  const mode = body.mode === 'local' ? 'local' : 'smart';
  const sanitizedHistory = [];
  if (Array.isArray(body.history)) {
    for (const item of body.history.slice(-6)) {
      if (item && typeof item.content === 'string' && item.content.trim()) {
        const role = item.role === 'bot' || item.role === 'assistant' ? 'assistant' : 'user';
        sanitizedHistory.push({
          role,
          content: item.content.trim().slice(0, 500)
        });
      }
    }
  }

  return {
    valid: true,
    message: rawMessage,
    mode,
    history: sanitizedHistory
  };
}

module.exports = {
  isOriginAllowed,
  getCorsHeaders,
  getClientIp,
  checkRateLimit,
  isVipConfigured,
  verifyPasscode,
  issueVipToken,
  verifyVipToken,
  extractVipToken,
  validateChatPayload
};
