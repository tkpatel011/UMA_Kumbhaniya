/**
 * Netlify Serverless Function: Verified Google Reviews Endpoint (/api/reviews)
 */

const { isOriginAllowed, getCorsHeaders, getClientIp, checkRateLimit } = require('../../server/security');
const { getGoogleReviews } = require('../../server/reviews-service');

exports.handler = async (event) => {
  const origin = event.headers?.origin || event.headers?.Origin || '';
  const headers = {
    ...getCorsHeaders(origin),
    'Cache-Control': 'public, max-age=300'
  };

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

  if (event.httpMethod !== 'GET') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: 'Method Not Allowed' })
    };
  }

  const clientIp = getClientIp(event);
  const rate = checkRateLimit(`reviews:${clientIp}`, 30, 60 * 1000, true);
  if (!rate.allowed) {
    return {
      statusCode: 429,
      headers: { ...headers, 'Retry-After': String(rate.retryAfterSec) },
      body: JSON.stringify({ error: 'Too many requests.' })
    };
  }

  try {
    const payload = await getGoogleReviews();
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(payload)
    };
  } catch (err) {
    console.error('[Reviews Function Error]:', err.message);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: 'Unable to load reviews right now.' })
    };
  }
};
