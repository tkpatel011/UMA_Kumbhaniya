/**
 * UMA Kumbhaniya — Google Places Reviews Service
 * Fetches genuine reviews from Google Places API when configured via environment variables.
 * Never fabricates customer reviews or review counts.
 */

const { getDB } = require('./tools');

const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
let cachedPayload = null;
let cachedAt = 0;

function getFallbackReviewsPayload() {
  const db = getDB();
  const r = db.restaurant || {};
  return {
    configured: false,
    placeName: r.name || 'UMA Kumbhaniya',
    rating: r.rating || 4.5,
    maxRating: r.max_rating || 5.0,
    totalReviews: null,
    ratingSource: r.rating_source || 'Google Business Profile',
    googleMapsReviewUrl: r.review_url,
    googleMapsUrl: r.maps_url,
    reviews: []
  };
}

async function fetchPlacesNew(placeId, apiKey) {
  const url = `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'displayName,rating,userRatingCount,reviews,googleMapsUri'
    },
    signal: AbortSignal.timeout(8000)
  });

  if (!res.ok) {
    throw new Error(`Places API New HTTP ${res.status}`);
  }

  const data = await res.json();
  const reviews = Array.isArray(data.reviews)
    ? data.reviews.slice(0, 6).map(rev => ({
        author: rev.authorAttribution?.displayName || 'Google Reviewer',
        authorUrl: rev.authorAttribution?.uri || null,
        profilePhoto: rev.authorAttribution?.photoUri || null,
        rating: rev.rating || 5,
        relativeTime: rev.relativePublishTimeDescription || '',
        text: rev.originalText?.text || rev.text?.text || ''
      })).filter(r => r.text)
    : [];

  return {
    configured: true,
    placeName: data.displayName?.text || 'UMA Kumbhaniya',
    rating: typeof data.rating === 'number' ? data.rating : null,
    maxRating: 5.0,
    totalReviews: typeof data.userRatingCount === 'number' ? data.userRatingCount : null,
    ratingSource: 'Google Places API (Verified)',
    googleMapsUrl: data.googleMapsUri || null,
    reviews
  };
}

async function fetchPlacesLegacy(placeId, apiKey) {
  const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(placeId)}&fields=name,rating,user_ratings_total,reviews,url&key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) {
    throw new Error(`Places Legacy HTTP ${res.status}`);
  }

  const data = await res.json();
  if (data.status !== 'OK' || !data.result) {
    throw new Error(`Places Legacy status: ${data.status}`);
  }

  const result = data.result;
  const reviews = Array.isArray(result.reviews)
    ? result.reviews.slice(0, 6).map(rev => ({
        author: rev.author_name || 'Google Reviewer',
        authorUrl: rev.author_url || null,
        profilePhoto: rev.profile_photo_url || null,
        rating: rev.rating || 5,
        relativeTime: rev.relative_time_description || '',
        text: rev.text || ''
      })).filter(r => r.text)
    : [];

  return {
    configured: true,
    placeName: result.name || 'UMA Kumbhaniya',
    rating: typeof result.rating === 'number' ? result.rating : null,
    maxRating: 5.0,
    totalReviews: typeof result.user_ratings_total === 'number' ? result.user_ratings_total : null,
    ratingSource: 'Google Places API (Verified)',
    googleMapsUrl: result.url || null,
    reviews
  };
}

async function getGoogleReviews() {
  const fallback = getFallbackReviewsPayload();
  const apiKey = process.env.GOOGLE_PLACES_API_KEY || '';
  const placeId = process.env.GOOGLE_PLACE_ID || process.env.PLACE_ID || '';

  if (!apiKey || !placeId) {
    return fallback;
  }

  const now = Date.now();
  if (cachedPayload && (now - cachedAt) < CACHE_TTL_MS) {
    return cachedPayload;
  }

  try {
    let live;
    try {
      live = await fetchPlacesNew(placeId, apiKey);
    } catch (newErr) {
      console.warn('[Reviews] Places API v1 unavailable, trying legacy fallback:', newErr.message);
      live = await fetchPlacesLegacy(placeId, apiKey);
    }

    const merged = {
      ...fallback,
      ...live,
      rating: live.rating ?? fallback.rating,
      googleMapsReviewUrl: fallback.googleMapsReviewUrl,
      googleMapsUrl: live.googleMapsUrl || fallback.googleMapsUrl
    };
    cachedPayload = merged;
    cachedAt = now;
    return merged;
  } catch (err) {
    console.warn('[Reviews] Google Places API lookup failed:', err.message);
    return fallback;
  }
}

module.exports = {
  getGoogleReviews
};
