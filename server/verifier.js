/**
 * UMA Kumbhaniya — Server-Side Fact Verifier & Guardrails
 * Validates critical facts (phone, opening hours, dish references)
 * against data/restaurant_db.json.
 */

const { getDB } = require('./tools');

function verifyAndGroundResponse(answerText, toolCallsData = []) {
  const db = getDB();
  const restaurant = db.restaurant || {};
  const officialPhone = restaurant.phone || '+91 90991 28700';
  const officialHours = restaurant.opening_hours?.display_text || 'All Days: 04:00 PM – 11:45 PM';
  let verifiedText = answerText || '';
  let sourceType = 'website';
  let sourceIds = [];

  const refusalPhrases = [
    "I couldn't find that information on the restaurant's website.",
    "I can only answer questions using information available on the restaurant's website."
  ];

  if (refusalPhrases.some(phrase => verifiedText.includes(phrase))) {
    return {
      answer: verifiedText,
      supported: false,
      sourceType: null,
      sourceIds: []
    };
  }

  if (toolCallsData && toolCallsData.length > 0) {
    const primaryTool = toolCallsData[0].name;
    if (primaryTool === 'search_menu' || primaryTool === 'get_menu_item') {
      sourceType = 'menu';
      if (toolCallsData[0].output && toolCallsData[0].output.items) {
        sourceIds = toolCallsData[0].output.items.map(i => i.id);
      } else if (toolCallsData[0].output && toolCallsData[0].output.item) {
        sourceIds = [toolCallsData[0].output.item.id];
      }
    } else if (['get_opening_hours', 'get_contact_info', 'get_restaurant_info'].includes(primaryTool)) {
      sourceType = 'restaurant_info';
      sourceIds = [restaurant.id || 'uma_kumbhaniya'];
    } else if (primaryTool === 'search_faq') {
      sourceType = 'faq';
      if (toolCallsData[0].output && toolCallsData[0].output.faqs) {
        sourceIds = toolCallsData[0].output.faqs.map(f => f.id);
      }
    }
  }

  // Phone number integrity check
  const phonePattern = /(?:\+91[\s-]?)?[6789]\d{9}/g;
  const foundPhones = verifiedText.match(phonePattern);
  if (foundPhones) {
    foundPhones.forEach(phone => {
      const clean = phone.replace(/[\s-]/g, '');
      if (clean !== '+919099128700' && clean !== '9099128700') {
        verifiedText = verifiedText.replace(phone, officialPhone);
      }
    });
  }

  // Opening hours integrity check
  const wrongHoursRegex = /\b(?:10:00|11:00|12:00|13:00|14:00|15:00|9:00|8:00|7:00|6:00)\s*(?:AM|am)\b/g;
  if (wrongHoursRegex.test(verifiedText) && !verifiedText.includes('04:00 PM')) {
    verifiedText += `\n\n*(Verified Hours: ${officialHours} IST in ${restaurant.address || 'Babra, Gujarat'})*`;
  }

  // Track mentioned menu items
  (db.menu || []).forEach(item => {
    if (verifiedText.includes(item.name) || verifiedText.includes(item.english_name)) {
      if (!sourceIds.includes(item.id)) {
        sourceIds.push(item.id);
      }
    }
  });

  return {
    answer: verifiedText.trim(),
    supported: true,
    sourceType,
    sourceIds
  };
}

module.exports = {
  verifyAndGroundResponse
};
