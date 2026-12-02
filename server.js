/**
 * UMA Kumbhaniya — Local / Production Express Server
 * Uses the same unified security, TasteAI, and Google Reviews modules as Netlify Functions.
 */

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const compression = require('compression');
const path = require('path');

const { getDB } = require('./server/tools');
const {
  isOriginAllowed,
  getClientIp,
  checkRateLimit,
  isVipConfigured,
  verifyPasscode,
  issueVipToken,
  verifyVipToken,
  extractVipToken,
  validateChatPayload
} = require('./server/security');
const { handleTasteAIChat, localClosedDomainEngine } = require('./server/tasteai-core');
const { getGoogleReviews } = require('./server/reviews-service');

const app = express();
const PORT = process.env.PORT || 3000;
const EIGHT_HOURS_MS = 8 * 60 * 60 * 1000;
const FIFTEEN_MIN_MS = 15 * 60 * 1000;
const ONE_MINUTE_MS = 60 * 1000;

app.disable('x-powered-by');
app.set('query parser', 'simple');
app.use(compression());
app.use(express.json({ limit: '32kb' }));

// Baseline HTTP security headers
app.use((req, res, next) => {
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(self), microphone=(), camera=()');
  next();
});

app.use('/api', cors({
  origin: (origin, callback) => {
    if (isOriginAllowed(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Origin not allowed by CORS'));
  },
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Canonical route redirects for IntelliVertex
app.get(['/digital-solutions.html', '/digital-solution.html', '/intellivertex'], (req, res) => {
  res.redirect(301, '/intellivertex.html');
});

// Static frontend hosting
app.use(express.static(path.join(__dirname), {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.html') || filePath.endsWith('.js') || filePath.endsWith('.css')) {
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    } else if (filePath.endsWith('.json')) {
      res.setHeader('Cache-Control', 'public, max-age=300');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=604800');
    }
  }
}));

// Health endpoint (non-sensitive status only)
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    restaurant: 'UMA Kumbhaniya',
    ai_configured: Boolean(process.env.GROQ_API_KEY || process.env.OPENAI_API_KEY || process.env.AI_KEY),
    reviews_configured: Boolean(process.env.GOOGLE_PLACES_API_KEY && (process.env.GOOGLE_PLACE_ID || process.env.PLACE_ID)),
    vip_configured: isVipConfigured()
  });
});

// Single-source-of-truth menu & info endpoints
app.get('/api/menu', (req, res) => {
  const db = getDB();
  res.json(db.menu || []);
});

app.get('/api/info', (req, res) => {
  const db = getDB();
  res.json(db.restaurant || {});
});

// VIP Auth verification & status
app.get('/api/ai/auth', (req, res) => {
  const token = extractVipToken(req.headers, {});
  res.json({
    vipConfigured: isVipConfigured(),
    aiConfigured: Boolean(
      (process.env.GROQ_API_KEY || '').trim()
      || (process.env.OPENAI_API_KEY || '').trim()
      || (process.env.AI_KEY || '').trim()
    ),
    authenticated: verifyVipToken(token)
  });
});

app.post('/api/ai/auth', (req, res) => {
  const clientIp = getClientIp(req);
  const rate = checkRateLimit(`auth:attempt:${clientIp}`, 5, FIFTEEN_MIN_MS, true);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    return res.status(429).json({ error: 'Too many unlock attempts. Please try again later.' });
  }

  if (!isVipConfigured()) {
    return res.status(503).json({ error: 'VIP access is not configured on the server.' });
  }

  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
  if (!passcode || passcode.length > 128) {
    return res.status(400).json({ error: 'Passcode is required.' });
  }

  if (!verifyPasscode(passcode)) {
    return res.status(401).json({ error: 'Incorrect VIP password.' });
  }

  const token = issueVipToken();
  return res.json({ ok: true, token });
});

// Unified TasteAI Chat endpoint
async function chatHandler(req, res) {
  const validation = validateChatPayload(req.body);
  if (!validation.valid) {
    return res.status(400).json({ error: validation.error });
  }

  const clientIp = getClientIp(req);
  const burstCheck = checkRateLimit(`chat:burst:${clientIp}`, 20, ONE_MINUTE_MS, true);
  if (!burstCheck.allowed) {
    res.setHeader('Retry-After', String(burstCheck.retryAfterSec));
    return res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
  }

  const token = extractVipToken(req.headers, req.body);
  const isVip = verifyVipToken(token);
  const canUseSmart = validation.mode === 'smart'
    ? (isVip || checkRateLimit(`chat:smart:${clientIp}`, 5, EIGHT_HOURS_MS, true).allowed)
    : false;

  try {
    const result = await handleTasteAIChat({
      message: validation.message,
      history: validation.history,
      mode: validation.mode,
      isVip,
      canUseSmart
    });
    return res.json(result);
  } catch (err) {
    console.error('[TasteAI Express Error]:', err.message);
    const fallback = localClosedDomainEngine(validation.message);
    return res.json({ ...fallback, modeUsed: 'local', vip: isVip });
  }
}

app.post('/api/ai/chat', chatHandler);
app.post('/api/chat', chatHandler);

// Live verified Google Places Reviews endpoint
app.get('/api/reviews', async (req, res) => {
  const clientIp = getClientIp(req);
  const rate = checkRateLimit(`reviews:${clientIp}`, 30, ONE_MINUTE_MS, true);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    return res.status(429).json({ error: 'Too many requests.' });
  }

  try {
    const payload = await getGoogleReviews();
    return res.json(payload);
  } catch (err) {
    console.error('[Reviews Express Error]:', err.message);
    return res.status(500).json({ error: 'Unable to load reviews right now.' });
  }
});

// Safe CORS / JSON error handler
app.use((err, req, res, next) => {
  if (err && err.message === 'Origin not allowed by CORS') {
    return res.status(403).json({ error: 'Origin not allowed' });
  }
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }
  return res.status(500).json({ error: 'Internal server error' });
});

if (require.main === module) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`UMA Kumbhaniya server listening on http://localhost:${PORT}`);
  });
}

module.exports = app;
