/**
 * UMA Kumbhaniya — Unified TasteAI Engine
 * Shared by both Express (server.js) and Netlify Functions (netlify/functions/chat.js)
 * Strictly grounded in data/restaurant_db.json.
 */

const { getDB, executeTool } = require('./tools');
const { verifyAndGroundResponse } = require('./verifier');

function buildSystemPrompt() {
  const db = getDB();
  const r = db.restaurant || {};
  const menuLines = (db.menu || []).map(item => {
    const status = item.available === false ? 'CURRENTLY UNAVAILABLE' : 'Available';
    return `- ${item.name} (${item.english_name}) [${item.category}] — ${item.price_display} | Status: ${status} | ${item.description}`;
  }).join('\n');

  const faqLines = (db.faqs || []).map(f => `- Q: ${f.question} A: ${f.answer}`).join('\n');

  return `You are TasteAI, the official food concierge for ${r.name} (${r.gujarati_name}) in ${r.address}.

VERIFIED BUSINESS DETAILS:
- Business Name: ${r.name} (${r.gujarati_name}) / ${r.full_brand}
- Location: ${r.address} (${r.postal_code})
- Opening Hours: ${r.opening_hours?.display_text || 'All Days: 04:00 PM – 11:45 PM'} IST
- Phone & WhatsApp: ${r.phone}
- Google Rating: ${r.rating} / ${r.max_rating} (${r.rating_source})
- Food Identity: 100% Pure Vegetarian Gujarati Bhajiya & Kumbhaniya served with Red Chutney and Green Chutney, Cold Drinks, and Kothi Ice Creams supplied by ${r.ice_cream_provider}.

IMPORTANT ACCURACY RULES:
- Never claim UMA Kumbhaniya manufactures its ice cream; state clearly that Kothi ice creams and candies are supplied by ${r.ice_cream_provider}.
- Never invent founding years, awards, unverified review counts, or dishes/prices not listed below.
- If a customer asks about an item marked "CURRENTLY UNAVAILABLE", clearly inform them that it is currently unavailable and suggest available alternatives.
- For takeaway or WhatsApp inquiries, remind customers that orders are confirmed directly by the shop.
- Answer warmly and concisely in markdown, in the language the customer uses (English, Gujarati, or Hindi).
- Output ONLY the final customer-facing answer. NEVER output internal thoughts or reasoning steps.

OFFICIAL MENU:
${menuLines}

FAQS:
${faqLines}`;
}

function cleanThinkingTraces(text) {
  if (!text || typeof text !== 'string') return '';
  let cleaned = text
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<reasoning>[\s\S]*?<\/reasoning>/gi, '')
    .replace(/^Here(?:'s| is) a thinking process:?[\s\S]*?(?=\n\s*\n|#|\*\*)/i, '')
    .replace(/^(?:All constraints met|All points check out|Response is ready|Ready to respond)\.?\s*/i, '')
    .trim();

  if (cleaned.includes('<think>') || /^Here(?:'s| is) a thinking process/i.test(cleaned)) {
    const parts = cleaned.split(/\n\s*\n+/);
    const filtered = parts.filter(p =>
      !p.includes('<think>') &&
      !/^Here(?:'s| is) a thinking process/i.test(p.trim()) &&
      !/^\d+\.\s*\*\*(?:Analyze|Check|Extract|Synthesize|Draft|Product|Store)/i.test(p.trim()) &&
      !/^\d+\.\s*(?:Analyze|Check|Extract|Synthesize|Draft|Product|Store)/i.test(p.trim()) &&
      !/^(?:All constraints met|All points check out|Response is ready)/i.test(p.trim())
    );
    cleaned = filtered.length > 0 ? filtered.join('\n\n').trim() : '';
  }

  return cleaned.trim();
}

function localClosedDomainEngine(userQuery) {
  const db = getDB();
  const r = db.restaurant || {};
  const menu = db.menu || [];
  const q = (userQuery || '').toLowerCase().trim();

  // 1. Out-of-domain guard
  const offTopicTriggers = [
    'who is the prime minister', 'who is the president', 'what is the capital of',
    'weather in', 'tell me a joke', 'write code', 'solve math', 'calculate',
    'python script', 'translate french'
  ];
  if (offTopicTriggers.some(t => q.includes(t))) {
    return {
      answer: "I can only answer questions using information available on UMA Kumbhaniya's website.",
      supported: false,
      sourceType: null,
      sourceIds: []
    };
  }

  // 2. Greetings (English & Gujarati transliteration)
  if (/^(?:hi+|hello|hey+|namaste|kem\s*cho|maja\s*ma|majama|su\s*chale|good\s*morning|good\s*afternoon|good\s*evening|pranam|jay\s*shri\s*krishna|jai\s*shri\s*krishna)\b/i.test(q)) {
    return verifyAndGroundResponse(
      `🙏 **Namaste! Welcome to ${r.name} (${r.gujarati_name}).**\n\nI am **TasteAI**, your food assistant grounded in our official menu. Ask me about:\n• 🌶 **Hot Kumbhaniya & Bhajiya** (All ₹50 / 100 gm with Red & Green Chutney)\n• 🍦 **Kothi Ice Creams by ${r.ice_cream_provider}** (Cups, 250g, 500g, 1kg & Candies)\n• 🥤 **Cold Drinks & Thandi Chaas** (All ₹20)\n• 🕐 **Hours:** ${r.opening_hours?.display_text}\n• 📍 **Location & Contact:** ${r.address} | ${r.phone}`,
      [{ name: 'get_restaurant_info' }]
    );
  }

  // 3. Special Malai Ice Cream removal check / Mawa Malai Candy redirect
  if (q.includes('malai ice cream') || q.includes('special malai') || q.includes('સ્પે. મલાઈ') || q.includes('મલાઈ કપ')) {
    return verifyAndGroundResponse(
      `ℹ️ **Special Malai Ice Cream** is not on our current menu.\n\nWe recommend these available Kothi ice creams & candies (supplied by ${r.ice_cream_provider}):\n• **સ્પે. ગોટાળો (Special Gotalo)** — ₹30 (Cup) | ₹80 (250g) | ₹150 (500g) | ₹290 (1kg)\n• **માવા બદામ (Mawa Badam)** — ₹30 (Cup) | ₹80 (250g) | ₹150 (500g) | ₹290 (1kg)\n• **માવા મલાઈ (કેન્ડી) (Mawa Malai Candy)** — ₹25 (Available!)`,
      [{ name: 'get_menu' }]
    );
  }

  // 4. Chutney / Ice cream supplier inquiries
  if (q.includes('chutney') || q.includes('ચટણી')) {
    return verifyAndGroundResponse(
      `🥣 **Signature Chutneys:**\nOur freshly fried Kumbhaniya and Bhajiya are served hot with **Red Chutney** and **Green Chutney**.`,
      [{ name: 'search_faq' }]
    );
  }

  if (q.includes('shraddha') || q.includes('supplier') || q.includes('brand') || q.includes('kothi') || q.includes('કોઠી')) {
    return verifyAndGroundResponse(
      `🍦 **${r.ice_cream_provider}:**\nOur Kothi ice creams and candies are supplied by **${r.ice_cream_provider}**.\n• **Flavors (Cup / 250g / 500g / 1kg):** Special Gotalo, Mawa Badam, Pineapple, American Dryfruit, UMA Special, Chocolate, Sitafal (₹30–₹40 per cup; ₹290–₹400 per 1 kg).\n• **Candies & Cones:** ₹15 – ₹35.`,
      [{ name: 'search_faq' }]
    );
  }

  // 5. Why choose / Specialities
  if (q.includes('why') || q.includes('choose') || q.includes('speciality') || q.includes('specialities') || q.includes('feature') || q.includes('કેમ')) {
    return verifyAndGroundResponse(
      `🌟 **What Makes ${r.name} Special:**\n\n1. 🌶 **Freshly Fried Gujarati Bhajiya:** Hot Kumbhaniya, Patti Marcha, Bharela Marcha, Methi Bhajiya, Bateta Puri, French Fries, and Ring Bhajiya (₹50 / 100 gm).\n2. 🥣 **Red & Green Chutney:** Served hot alongside every bhajiya batch.\n3. 🍦 **Kothi Ice Cream (${r.ice_cream_provider}):** Available in Cup, 250 gm, 500 gm, and 1 kg packs plus stick candies and cones.\n4. 🌱 **100% Pure Vegetarian:** Prepared fresh every evening in ${r.address}.\n5. ⭐ **${r.rating}/5 Rating** on ${r.rating_source}.\n\n📍 *Open ${r.opening_hours?.display_text}*`,
      [{ name: 'get_restaurant_info' }]
    );
  }

  // 6. Recommendations
  if (q.includes('recommend') || q.includes('popular') || q.includes('best') || q.includes('famous') || q.includes('must try') || q.includes('suggest')) {
    const popular = menu.filter(i => i.popular && i.available !== false).slice(0, 5);
    const list = popular.map(i => `• **${i.name}** (${i.english_name}) — ${i.price_display}`).join('\n');
    return verifyAndGroundResponse(
      `🌟 **Popular Picks at ${r.name}:**\n\n${list}\n\n*All Bhajiya are served with Red & Green chutney, and ice creams are supplied by ${r.ice_cream_provider}.*`,
      [{ name: 'search_menu', output: { items: popular } }]
    );
  }

  // 7. Full Menu overview
  if (q.includes('menu') || q.includes('what do you serve') || q.includes('what do you have') || q.includes('items') || q.includes('dishes') || q.includes('list')) {
    const bhajiya = menu.filter(i => i.category_key === 'bhajiya' && i.available !== false).map(i => i.name).join(', ');
    const drinks = menu.filter(i => i.category_key === 'drinks' && i.available !== false).map(i => i.name).join(', ');
    return verifyAndGroundResponse(
      `🍽 **${r.name} Menu Overview:**\n\n• 🌶 **ભજીયા (All ₹50 / 100 gm):** ${bhajiya}\n• 🍦 **કોઠી આઈસ્ક્રીમ (${r.ice_cream_provider}):** Cups ₹30–₹40 | 250g ₹80–₹100 | 500g ₹150–₹200 | 1kg ₹290–₹400 | Candies & Cones ₹15–₹35\n• 🥤 **કોલ્ડ્રિંક્સ (All ₹20):** ${drinks}\n\n*You can filter, search, build a WhatsApp inquiry, or download the updated Menu PDF right from the Menu section!*`,
      [{ name: 'search_menu', output: { items: menu } }]
    );
  }

  // 8. Vegetarian inquiry
  if (q.includes('veg') || q.includes('vegetarian') || q.includes('egg') || q.includes('non veg') || q.includes('pure')) {
    return verifyAndGroundResponse(
      `🌱 **100% Pure Vegetarian:**\nAll snacks, Kumbhaniya, Bhajiya, ice creams, candies, and drinks at ${r.name} are 100% pure vegetarian.`,
      [{ name: 'search_faq' }]
    );
  }

  // 9. Pricing overview
  if (q.includes('price') || q.includes('pricing') || q.includes('cost') || q.includes('rate') || q.includes('how much') || q.includes('ભાવ')) {
    return verifyAndGroundResponse(
      `💰 **Current Menu Pricing:**\n• **All Bhajiya & Kumbhaniya:** ₹50 per 100 gm\n• **Cold Drinks & Thandi Chaas:** ₹20\n• **Kothi Ice Cream Cups:** ₹30 – ₹40\n• **250 gm Packs:** ₹80 – ₹100 | **500 gm:** ₹150 – ₹200 | **1 kg:** ₹290 – ₹400\n• **Stick Candies & Cone:** ₹15 – ₹35\n*All prices are inclusive of applicable taxes.*`,
      [{ name: 'search_menu' }]
    );
  }

  // 10. Opening hours
  if (q.includes('hour') || q.includes('time') || q.includes('open') || q.includes('close') || q.includes('timing') || q.includes('ક્યારે') || q.includes('સમય')) {
    const hours = executeTool('get_opening_hours');
    return verifyAndGroundResponse(
      `🕐 **Opening Hours:**\nWe are open **${hours.display_text} IST** in ${r.address}.`,
      [{ name: 'get_opening_hours', output: hours }]
    );
  }

  // 11. Location / Directions
  if (q.includes('where') || q.includes('location') || q.includes('address') || q.includes('map') || q.includes('direction') || q.includes('ક્યાં') || q.includes('સરનામું')) {
    const contact = executeTool('get_contact_info');
    return verifyAndGroundResponse(
      `📍 **Location & Directions:**\n${r.name} is located in **${contact.address} (${contact.postal_code})**.\n[Open in Google Maps](${contact.maps_url})`,
      [{ name: 'get_contact_info', output: contact }]
    );
  }

  // 12. Phone / WhatsApp / Order
  if (q.includes('phone') || q.includes('call') || q.includes('number') || q.includes('whatsapp') || q.includes('contact') || q.includes('order') || q.includes('takeaway') || q.includes('ફોન')) {
    const contact = executeTool('get_contact_info');
    return verifyAndGroundResponse(
      `📞 **Phone & WhatsApp Contact:**\nCall or WhatsApp us at **${contact.phone}** for takeaway inquiries. You can also build an order summary in the menu cart and send it via WhatsApp — orders are confirmed directly by the shop.`,
      [{ name: 'get_contact_info', output: contact }]
    );
  }

  // 13. Price filter ("under 50")
  const priceMatch = q.match(/(?:under|below|less than|within)\s*(?:₹|rs\.?|inr)?\s*(\d+)/i);
  if (priceMatch) {
    const maxP = parseInt(priceMatch[1], 10);
    const menuResult = executeTool('search_menu', { max_price: maxP, available_only: true });
    if (menuResult.count > 0) {
      const itemsList = menuResult.items.map(i => `• **${i.name}** (${i.english_name}): ${i.price_display}`).join('\n');
      return verifyAndGroundResponse(`✨ **Available Items Starting at ₹${maxP} or Less:**\n\n${itemsList}`, [{ name: 'search_menu', output: menuResult }]);
    }
  }

  // 14. Category shortcuts
  if (q.includes('snack') || q.includes('bhajiya') || q.includes('kumbhaniya') || q.includes('ભજીયા') || q.includes('કુંભણીયા') || q.includes('marcha') || q.includes('ring') || q.includes('fries')) {
    const menuResult = executeTool('search_menu', { category: 'bhajiya' });
    const itemsList = menuResult.items.map(i => `• **${i.name}** (${i.english_name}) — ${i.price_display} (${i.portion})`).join('\n');
    return verifyAndGroundResponse(`🌶 **Kumbhaniya & Bhajiya (All ₹50 / 100 gm, served with Red & Green Chutney):**\n\n${itemsList}`, [{ name: 'search_menu', output: menuResult }]);
  }

  if (q.includes('ice cream') || q.includes('icecream') || q.includes('dessert') || q.includes('આઈસ્ક્રીમ') || q.includes('candy') || q.includes('gotalo') || q.includes('chikoo') || q.includes('ચીકુ')) {
    const menuResult = executeTool('search_menu', { category: 'ice-cream' });
    const itemsList = menuResult.items.map(i => {
      const availNote = i.available === false ? ' *(Currently Unavailable)*' : '';
      return `• **${i.name}** (${i.english_name}) — ${i.price_display}${availNote}`;
    }).join('\n');
    return verifyAndGroundResponse(`🍦 **Kothi Ice Creams & Candies (Supplied by ${r.ice_cream_provider}):**\n\n${itemsList}`, [{ name: 'search_menu', output: menuResult }]);
  }

  if (q.includes('drink') || q.includes('chaas') || q.includes('beverage') || q.includes('cold') || q.includes('છાસ') || q.includes('સોસીયો') || q.includes('maaza') || q.includes('sprite')) {
    const menuResult = executeTool('search_menu', { category: 'drinks' });
    const itemsList = menuResult.items.map(i => `• **${i.name}** (${i.english_name}) — ${i.price_display}`).join('\n');
    return verifyAndGroundResponse(`🥤 **Cold Drinks & Thandi Chaas (All ₹20):**\n\n${itemsList}`, [{ name: 'search_menu', output: menuResult }]);
  }

  // 15. Dish keyword search
  const menuSearch = executeTool('search_menu', { query: q });
  if (menuSearch.count > 0) {
    const itemsList = menuSearch.items.map(i => {
      const status = i.available === false ? ' *(Currently Unavailable)*' : '';
      return `• **${i.name}** (${i.english_name}) [${i.category}]: ${i.price_display}${status} — *${i.description}*`;
    }).join('\n');
    return verifyAndGroundResponse(`✨ **Matching Menu Item(s):**\n\n${itemsList}`, [{ name: 'search_menu', output: menuSearch }]);
  }

  // 16. FAQ search
  const faqSearch = executeTool('search_faq', { query: q });
  if (faqSearch.count > 0) {
    return verifyAndGroundResponse(`✦ **${faqSearch.faqs[0].question}**\n${faqSearch.faqs[0].answer}`, [{ name: 'search_faq', output: faqSearch }]);
  }

  // 17. About
  if (q.includes('about') || q.includes('who are you') || q.includes('shop')) {
    return verifyAndGroundResponse(
      `🏛 **About ${r.name}:**\n${db.website_content?.[0]?.content || ''}`,
      [{ name: 'search_website_content' }]
    );
  }

  return {
    answer: `I couldn't find that specific detail on our website. Please call or WhatsApp us at **${r.phone}** for help!`,
    supported: false,
    sourceType: null,
    sourceIds: []
  };
}

function cleanEnvValue(value) {
  return String(value || '').trim().replace(/^['"]+|['"]+$/g, '').trim();
}

async function runLLMCompletion({ messages, apiKey, apiUrl, modelName }) {
  const openAiKey = cleanEnvValue(process.env.OPENAI_API_KEY);
  const groqKey = cleanEnvValue(process.env.GROQ_API_KEY || process.env.AI_KEY);
  const resolvedKey = cleanEnvValue(apiKey) || groqKey || openAiKey;
  const isOpenAI = Boolean(openAiKey && (!resolvedKey || resolvedKey === openAiKey));
  const endpoint = cleanEnvValue(apiUrl)
    || cleanEnvValue(process.env.LLAMA_API_URL)
    || (isOpenAI ? 'https://api.openai.com/v1/chat/completions' : 'https://api.groq.com/openai/v1/chat/completions');
  const model = cleanEnvValue(modelName)
    || (isOpenAI
      ? (cleanEnvValue(process.env.OPENAI_MODEL) || 'gpt-4o-mini')
      : (cleanEnvValue(process.env.GROQ_MODEL) || cleanEnvValue(process.env.OPENAI_MODEL) || cleanEnvValue(process.env.LLAMA_MODEL) || 'llama-3.3-70b-versatile'));

  const conversation = [
    { role: 'system', content: buildSystemPrompt() },
    ...(messages || [])
  ];

  const isReasoningOss = /gpt-oss/i.test(model);
  const requestPayload = {
    model,
    messages: conversation,
    temperature: 0.25,
    max_tokens: isReasoningOss ? 900 : 600
  };
  if (isReasoningOss && !isOpenAI) {
    requestPayload.reasoning_effort = 'low';
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${resolvedKey}`,
      'User-Agent': 'UMA-Kumbhaniya-TasteAI/2.0'
    },
    body: JSON.stringify(requestPayload),
    signal: AbortSignal.timeout(9000)
  });

  if (!response.ok) {
    throw new Error(`Upstream AI status ${response.status}`);
  }

  const result = await response.json();
  const rawContent = result.choices?.[0]?.message?.content || '';
  const cleaned = cleanThinkingTraces(rawContent);
  if (!cleaned) {
    throw new Error('Empty AI response after sanitization');
  }

  return verifyAndGroundResponse(cleaned, [{ name: 'search_menu', output: { items: getDB().menu || [] } }]);
}

function classifyFallbackReason(err) {
  const msg = String(err?.message || '');
  const statusMatch = msg.match(/Upstream AI status (\d{3})/);
  if (statusMatch) return `upstream_${statusMatch[1]}`;
  if (err?.name === 'TimeoutError' || /timed? ?out|abort/i.test(msg)) return 'upstream_timeout';
  if (/Empty AI response/i.test(msg)) return 'upstream_empty';
  return 'upstream_error';
}

async function handleTasteAIChat({ message, history, mode, isVip, canUseSmart }) {
  const apiKey = cleanEnvValue(process.env.GROQ_API_KEY)
    || cleanEnvValue(process.env.OPENAI_API_KEY)
    || cleanEnvValue(process.env.AI_KEY);
  let fallbackReason = null;

  if (mode === 'smart' && canUseSmart) {
    if (!apiKey) {
      fallbackReason = 'no_api_key';
    } else {
      try {
        const llmResult = await runLLMCompletion({
          messages: [...history, { role: 'user', content: message }],
          apiKey,
          apiUrl: process.env.OPENAI_API_URL
        });
        return { ...llmResult, modeUsed: 'smart', vip: Boolean(isVip) };
      } catch (err) {
        console.warn('[TasteAI] Upstream AI fallback triggered:', err.message);
        fallbackReason = classifyFallbackReason(err);
      }
    }
  } else if (mode === 'smart' && !canUseSmart) {
    fallbackReason = 'limit_reached';
  }

  const localResult = localClosedDomainEngine(message);
  return { ...localResult, modeUsed: 'local', vip: Boolean(isVip), ...(fallbackReason ? { fallbackReason } : {}) };
}

module.exports = {
  buildSystemPrompt,
  cleanThinkingTraces,
  localClosedDomainEngine,
  runLLMCompletion,
  handleTasteAIChat
};
