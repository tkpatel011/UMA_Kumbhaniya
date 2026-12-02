/**
 * Netlify Serverless Function: VIP Auth Endpoint (/api/ai/auth)
 * Validates VIP passcode strictly on the server via environment variables
 * and issues a short-lived HMAC-signed bearer token.
 */

const {
  isOriginAllowed,
  getCorsHeaders,
  getClientIp,
  checkRateLimit,
  isVipConfigured,
  verifyPasscode,
  issueVipToken,
  extractVipToken,
  verifyVipToken
} = require('../../server/security');

const FIFTEEN_MIN_MS = 15 * 60 * 1000;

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

  if (event.httpMethod === 'GET') {
    const token = extractVipToken(event.headers, {});
    const aiConfigured = Boolean(
      (process.env.GROQ_API_KEY || '').trim()
      || (process.env.OPENAI_API_KEY || '').trim()
      || (process.env.AI_KEY || '').trim()
    );
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        vipConfigured: isVipConfigured(),
        aiConfigured,
        authenticated: verifyVipToken(token)
      })
    };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: 'Method Not Allowed' })
    };
  }

  const clientIp = getClientIp(event);
  const authRate = checkRateLimit(`auth:attempt:${clientIp}`, 5, FIFTEEN_MIN_MS, true);
  if (!authRate.allowed) {
    return {
      statusCode: 429,
      headers: { ...headers, 'Retry-After': String(authRate.retryAfterSec) },
      body: JSON.stringify({ error: 'Too many unlock attempts. Please try again later.' })
    };
  }

  if (!isVipConfigured()) {
    return {
      statusCode: 503,
      headers,
      body: JSON.stringify({ error: 'VIP access is not configured on the server.' })
    };
  }

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ error: 'Invalid JSON body' })
    };
  }

  const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
  if (!passcode || passcode.length > 128) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ error: 'Passcode is required.' })
    };
  }

  if (!verifyPasscode(passcode)) {
    return {
      statusCode: 401,
      headers,
      body: JSON.stringify({ error: 'Incorrect VIP password.' })
    };
  }

  const token = issueVipToken();
  return {
    statusCode: 200,
    headers,
    body: JSON.stringify({ ok: true, token })
  };
};
