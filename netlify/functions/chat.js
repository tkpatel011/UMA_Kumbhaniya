/**
 * Netlify Serverless Function: TasteAI Chat Endpoint (/api/ai/chat)
 * Shares unified validation, rate limiting, VIP verification, and grounded TasteAI engine.
 */

const {
  isOriginAllowed,
  getCorsHeaders,
  getClientIp,
  checkRateLimit,
  extractVipToken,
  verifyVipToken,
  validateChatPayload
} = require('../../server/security');
const { handleTasteAIChat, localClosedDomainEngine } = require('../../server/tasteai-core');

const EIGHT_HOURS_MS = 8 * 60 * 60 * 1000;
const ONE_MINUTE_MS = 60 * 1000;

exports.handler = async (event) => {
  const origin = event.headers?.origin || event.headers?.Origin || '';
  const headers = getCorsHeaders(origin);

  if (origin && !isOriginAllowed(origin)) {
    return {
      statusCode: 403,
      headers,
      body: JSON.stringify({ error: 'Origin not allowed' })
    };
  }

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: 'Method Not Allowed' })
    };
  }

  let body;
  try {
    if (event.body && event.body.length > 32768) {
      return {
        statusCode: 413,
        headers,
        body: JSON.stringify({ error: 'Request payload too large' })
      };
    }
    body = JSON.parse(event.body || '{}');
  } catch {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ error: 'Invalid JSON body' })
    };
  }

  const validation = validateChatPayload(body);
  if (!validation.valid) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ error: validation.error })
    };
  }

  const clientIp = getClientIp(event);
  const burstCheck = checkRateLimit(`chat:burst:${clientIp}`, 20, ONE_MINUTE_MS, true);
  if (!burstCheck.allowed) {
    return {
      statusCode: 429,
      headers: { ...headers, 'Retry-After': String(burstCheck.retryAfterSec) },
      body: JSON.stringify({ error: 'Too many requests. Please wait a moment and try again.' })
    };
  }

  const token = extractVipToken(event.headers, body);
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

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(result)
    };
  } catch (err) {
    console.error('[TasteAI Function Error]:', err.message);
    const fallback = localClosedDomainEngine(validation.message);
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ ...fallback, modeUsed: 'local', vip: isVip })
    };
  }
};
