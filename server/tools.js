/**
 * UMA Kumbhaniya — Closed-Domain Restaurant Tools
 * Executes verified database queries against data/restaurant_db.json
 */

const fs = require('fs');
const path = require('path');

function resolveDbPath() {
  const candidates = [
    path.join(__dirname, '../data/restaurant_db.json'),
    path.join(process.cwd(), 'data/restaurant_db.json')
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return candidates[0];
}

function getDB() {
  try {
    const raw = fs.readFileSync(resolveDbPath(), 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('Error reading restaurant_db.json:', err.message);
    return { restaurant: {}, categories: [], menu: [], faqs: [], website_content: [] };
  }
}

function search_menu({ query, category, max_price, min_price, vegetarian, spicy, available_only } = {}) {
  const db = getDB();
  let results = [...(db.menu || [])];

  if (category) {
    const catLower = category.toLowerCase().trim();
    results = results.filter(item =>
      item.category.toLowerCase().includes(catLower) ||
      item.category_key.toLowerCase().includes(catLower)
    );
  }

  if (typeof max_price === 'number') {
    results = results.filter(item => item.price <= max_price);
  }

  if (typeof min_price === 'number') {
    results = results.filter(item => item.price >= min_price);
  }

  if (typeof vegetarian === 'boolean') {
    results = results.filter(item => item.vegetarian === vegetarian);
  }

  if (typeof spicy === 'boolean') {
    results = results.filter(item => item.spicy === spicy);
  }

  if (typeof available_only === 'boolean') {
    results = results.filter(item => (item.available !== false) === available_only);
  }

  if (query) {
    const q = query.toLowerCase().trim();
    results = results.filter(item =>
      item.name.toLowerCase().includes(q) ||
      item.english_name.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      (item.keywords || '').toLowerCase().includes(q)
    );
  }

  return {
    count: results.length,
    items: results.map(item => ({
      id: item.id,
      name: item.name,
      english_name: item.english_name,
      category: item.category,
      category_key: item.category_key,
      price: item.price,
      price_display: item.price_display,
      portion: item.portion,
      variants: item.variants || [],
      available: item.available !== false,
      description: item.description
    }))
  };
}

function get_menu_item({ item_id } = {}) {
  if (!item_id) return { error: 'Missing item_id parameter' };
  const db = getDB();
  const target = item_id.toLowerCase().trim();
  const item = (db.menu || []).find(m =>
    m.id.toLowerCase() === target ||
    m.name.toLowerCase() === target ||
    m.english_name.toLowerCase() === target
  );

  if (!item) {
    return { found: false, message: 'Item not found in official menu' };
  }

  return {
    found: true,
    item: {
      id: item.id,
      name: item.name,
      english_name: item.english_name,
      category: item.category,
      price: item.price,
      price_display: item.price_display,
      portion: item.portion,
      variants: item.variants || [],
      available: item.available !== false,
      description: item.description,
      vegetarian: item.vegetarian,
      spicy: item.spicy
    }
  };
}

function get_restaurant_info() {
  const db = getDB();
  const r = db.restaurant || {};
  return {
    name: r.name,
    gujarati_name: r.gujarati_name,
    full_brand: r.full_brand,
    tagline: r.tagline,
    cuisine: r.cuisine,
    chutneys: r.chutneys,
    ice_cream_provider: r.ice_cream_provider,
    address: r.address,
    city: r.city,
    state: r.state,
    country: r.country,
    postal_code: r.postal_code,
    phone: r.phone,
    whatsapp_number: r.whatsapp_number,
    rating: `${r.rating} / ${r.max_rating} (${r.rating_source})`,
    opening_hours: r.opening_hours?.display_text,
    policies: r.policies
  };
}

function get_opening_hours() {
  const db = getDB();
  const r = db.restaurant || {};
  return {
    restaurant_name: r.name,
    days: r.opening_hours?.days,
    display_text: r.opening_hours?.display_text,
    open_time: r.opening_hours?.open_time_ist,
    close_time: r.opening_hours?.close_time_ist,
    note: r.opening_hours?.note
  };
}

function get_contact_info() {
  const db = getDB();
  const r = db.restaurant || {};
  return {
    name: r.name,
    phone: r.phone,
    whatsapp_number: r.whatsapp_number,
    address: r.address,
    city: r.city,
    state: r.state,
    postal_code: r.postal_code,
    maps_url: r.maps_url,
    reviews_url: r.review_url,
    ordering_note: `Call ${r.phone} or send a WhatsApp inquiry (orders are confirmed directly by the shop).`
  };
}

function search_faq({ query } = {}) {
  const db = getDB();
  const faqs = db.faqs || [];
  if (!query) return { count: faqs.length, faqs };

  const q = query.toLowerCase().trim();
  const matched = faqs.filter(f =>
    f.question.toLowerCase().includes(q) ||
    f.answer.toLowerCase().includes(q)
  );

  return {
    count: matched.length,
    faqs: matched
  };
}

function search_website_content({ query } = {}) {
  const db = getDB();
  const content = db.website_content || [];
  if (!query) return { count: content.length, content };

  const q = query.toLowerCase().trim();
  const matched = content.filter(c =>
    c.topic.toLowerCase().includes(q) ||
    c.content.toLowerCase().includes(q)
  );

  return {
    count: matched.length,
    content: matched.length > 0 ? matched : content
  };
}

function executeTool(name, args = {}) {
  switch (name) {
    case 'search_menu': return search_menu(args);
    case 'get_menu_item': return get_menu_item(args);
    case 'get_restaurant_info': return get_restaurant_info();
    case 'get_opening_hours': return get_opening_hours();
    case 'get_contact_info': return get_contact_info();
    case 'search_faq': return search_faq(args);
    case 'search_website_content': return search_website_content(args);
    default: return { error: `Tool ${name} not found` };
  }
}

module.exports = {
  getDB,
  search_menu,
  get_menu_item,
  get_restaurant_info,
  get_opening_hours,
  get_contact_info,
  search_faq,
  search_website_content,
  executeTool
};
