/* ==========================================================================
   UMA KUMBHANIYA — FRONTEND APPLICATION
   Single-source-of-truth driven by /data/restaurant_db.json
   ========================================================================== */

document.addEventListener('DOMContentLoaded', async () => {
  'use strict';

  // ------------------------------------------------------------------------
  // 1. Safe Helpers & Toast
  // ------------------------------------------------------------------------
  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message) {
    const toast = document.getElementById('toastNotification');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      toast.classList.remove('show');
    }, 2800);
  }

  async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  window.addEventListener('unhandledrejection', (event) => {
    console.warn('[UMA Kumbhaniya] Unhandled async error:', event.reason?.message || event.reason);
  });

  // Fallback for any failed food/gallery image load without causing layout collapse
  document.addEventListener('error', (event) => {
    const img = event.target;
    if (img && img.tagName === 'IMG' && !img.dataset.fallbackApplied) {
      img.dataset.fallbackApplied = '1';
      img.src = 'assets/brand/logo.png';
    }
  }, true);

  // ------------------------------------------------------------------------
  // 2. Centralized Data Loading
  // ------------------------------------------------------------------------
  let db = { restaurant: {}, categories: [], menu: [], faqs: [], website_content: [] };
  try {
    const res = await fetchWithTimeout('/data/restaurant_db.json', { cache: 'no-cache' }, 8000);
    if (res.ok) {
      db = await res.json();
    } else {
      console.warn('[UMA Kumbhaniya] Menu data request returned HTTP', res.status);
    }
  } catch (err) {
    console.warn('Could not load restaurant_db.json:', err?.message || err);
  }

  const restaurant = db.restaurant || {};
  const menuItems = Array.isArray(db.menu) ? db.menu : [];
  const whatsappNumber = restaurant.whatsapp_number || '919099128700';
  const restaurantPhone = restaurant.phone || '+91 90991 28700';
  const restaurantLat = restaurant.coordinates?.latitude || 21.8421255;
  const restaurantLng = restaurant.coordinates?.longitude || 71.2986685;

  // ------------------------------------------------------------------------
  // 3. Language Switcher (English ↔ Gujarati)
  // ------------------------------------------------------------------------
  const langTranslations = {
    en: {
      navHome: 'Home',
      navSpecialities: 'Our Specialities',
      navMenu: 'Menu',
      navAbout: 'About Us',
      navGallery: 'Gallery',
      navContact: 'Contact',
      navOrderCta: '<i class="fab fa-whatsapp" aria-hidden="true"></i> Order Now',
      btnShareNav: '<i class="fas fa-share-nodes" aria-hidden="true"></i> Share',
      heroEyebrow: 'ઉમા કુંભણીયા &amp; કોઠી આઈસ્ક્રીમ • બાબરા, ગુજરાત',
      heroLead: 'Authentic Gujarati Kumbhaniya &amp; hot Bhajiya fried fresh to order with signature Red &amp; Green chutney, paired with chilled drinks and Kothi Ice Cream supplied by Shraddha Kothi Icecream.',
      heroMetricFresh: 'Hot Batches Daily',
      heroCtaMenu: '<i class="fas fa-utensils" aria-hidden="true"></i> Explore Menu',
      heroCtaVisit: '<i class="fas fa-location-arrow" aria-hidden="true"></i> Visit Us',
      heroCtaAi: '<i class="fas fa-sparkles" aria-hidden="true"></i> Ask TasteAI',
      qaCall: 'Call Directly',
      qaWhatsapp: 'WhatsApp Us',
      qaHours: 'Opening Hours',
      qaDirections: 'Get Directions',
      eyebrowSpecialities: 'Our Specialities',
      titleSpecialities: 'What We Serve in <em>Babra</em>',
      subtitleSpecialities: 'Freshly fried Gujarati bhajiya with Red &amp; Green chutney, cold drinks, and Kothi ice cream supplied by Shraddha Kothi Icecream.',
      spec1Tag: 'Signature Hot Snacks',
      spec1Title: 'Kumbhaniya &amp; Bhajiya',
      spec1Desc: 'Crisp Kumbhaniya, Patti Marcha, Bharela Marcha, Methi Bhajiya, Bateta Puri, French Fries &amp; Ring Bhajiya served with Red &amp; Green chutney.',
      spec2Tag: 'Shraddha Kothi Icecream',
      spec2Title: 'Kothi Ice Cream',
      spec2Desc: 'Rich Kothi flavors supplied by Shraddha Kothi Icecream — Special Gotalo, Mawa Badam, Pineapple, American Dryfruit, UMA Special, Chocolate &amp; Sitafal.',
      spec3Tag: 'Sticks &amp; Cones',
      spec3Title: 'Candies &amp; Cones',
      spec3Desc: 'Mawa Malai, Mawa Topra, Jamun, Oreo, Chikoo, Strawberry, Amul Frostik, Raspberry candies and crispy Chocolate Cone.',
      spec4Tag: 'Chilled Pairings',
      spec4Title: 'Cold Drinks &amp; Thandi Chaas',
      spec4Desc: 'Refresh alongside hot bhajiya with chilled Thandi Chaas, Gujarati Sosyo, Thums Up, Sprite, and Maaza.',
      popularTitle: 'Popular Menu Favorites',
      popularSub: 'Customer favorites across bhajiya, Kothi ice cream, and chilled drinks',
      popularSeeAll: 'Browse Full Menu <i class="fas fa-arrow-right" aria-hidden="true"></i>',
      eyebrowMenu: 'Complete Menu',
      titleMenu: 'Freshly Made <em>Every Evening</em>',
      subtitleMenu: 'Browse all 28 items, filter by category, check pack sizes, or build a WhatsApp takeaway inquiry.',
      searchPlaceholder: 'Search menu (e.g. કુંભણીયા, Ring Bhajiya, Gotalo, Chikoo, Chaas)...',
      btnAvailFilter: 'Available Only',
      menuSupplierNote: '<i class="fas fa-info-circle" aria-hidden="true"></i> Kothi Ice Creams supplied by <strong>Shraddha Kothi Icecream</strong> • Chutney: Red &amp; Green',
      btnFullMenu: '<i class="fas fa-book-open" aria-hidden="true"></i> Complete Price List',
      btnDownloadPdf: '<i class="fas fa-download" aria-hidden="true"></i> Download Menu PDF',
      eyebrowAbout: 'About UMA Kumbhaniya',
      titleAbout: 'Authentic Gujarati Snacks &amp; <em>Kothi Ice Cream</em> in Babra',
      aboutPara1: '<strong>UMA Kumbhaniya (<span lang="gu">ઉમા કુંભણીયા</span>)</strong> is a pure vegetarian Gujarati Bhajiya, snacks, cold drinks, and ice cream shop located in Babra, Gujarat. Every evening from 4:00 PM to 11:45 PM, we prepare hot, crisp Kumbhaniya and assorted Bhajiya batches fresh to order.',
      aboutPara2: 'Our signature bhajiya — from Kumbhaniya and Methi Bhajiya to stuffed Bharela Marcha and Ring Bhajiya — are served hot with our Red chutney and Green chutney. To complete the visit, we serve Kothi ice creams, family packs, stick candies, and cones supplied by <strong>Shraddha Kothi Icecream</strong> alongside chilled Thandi Chaas and cold drinks.',
      aboutPillar1: '100% Pure Vegetarian Gujarati kitchen',
      aboutPillar2: 'Fresh evening batches with Red &amp; Green chutney',
      aboutPillar3: 'Ice cream supplied by Shraddha Kothi Icecream',
      aboutPillar4: 'Friendly walk-in service &amp; takeaway inquiries',
      eyebrowReviews: 'Customer Reviews',
      titleReviews: 'Verified on <em>Google</em>',
      subtitleReviews: 'Genuine customer feedback from our Google Business Profile',
      btnWriteReview: '<i class="fab fa-google" aria-hidden="true"></i> View / Write Google Review',
      eyebrowGallery: 'Food Gallery',
      titleGallery: 'Fresh From Our <em>Kitchen &amp; Counter</em>',
      subtitleGallery: 'Tap any photograph to view it larger',
      eyebrowContact: 'Location &amp; Contact',
      titleContact: 'Visit Us in <em>Babra</em>',
      subtitleContact: 'Walk-in dining and takeaway orders daily from 4:00 PM to 11:45 PM',
      contactAddrTitle: 'Address &amp; Location',
      contactPhoneTitle: 'Phone &amp; WhatsApp',
      contactHoursTitle: 'Opening Hours',
      visitCard2Lead: '<i class="fas fa-route" aria-hidden="true"></i> Check your distance to UMA Kumbhaniya',
      btnFindDistance: '<i class="fas fa-location-crosshairs" aria-hidden="true"></i> Find Distance',
      btnCallUs: '<i class="fas fa-phone-alt" aria-hidden="true"></i> Call Shop',
      btnOpenNav: '<i class="fas fa-diamond-turn-right" aria-hidden="true"></i> Get Directions',
      contactFormTitle: 'Send Us a Message',
      contactFormSub: 'Have a question, takeaway inquiry, or feedback? Send us a note below.',
      lblFormName: 'Your Name <span class="required">*</span>',
      lblFormPhone: 'Phone Number <span class="required">*</span>',
      lblFormMsg: 'Your Message <span class="required">*</span>',
      phFormName: 'Enter your full name',
      phFormPhone: 'Enter 10-digit mobile number',
      phFormMsg: 'Tell us how we can help...',
      btnSendMsg: '<i class="fas fa-paper-plane" aria-hidden="true"></i> Send Message',
      footerText: 'Freshly fried Gujarati Kumbhaniya &amp; Bhajiya with Red &amp; Green chutney, chilled drinks, and Kothi ice creams supplied by Shraddha Kothi Icecream in Babra.',
      footerNavTitle: 'Quick Navigation',
      footerContactTitle: 'Shop Information',
      footerCopyright: '© 2026 UMA Kumbhaniya, Babra. All Rights Reserved.',
      shareTitle: '<i class="fas fa-share-nodes" aria-hidden="true"></i> Share UMA Kumbhaniya',
      shareSub: 'Share UMA Kumbhaniya\'s menu &amp; location in Babra with friends and family!',
      copyLinkBtn: 'Copy Link'
    },
    gu: {
      navHome: 'હોમ',
      navSpecialities: 'અમારી વિશેષતા',
      navMenu: 'મેનુ',
      navAbout: 'અમારા વિશે',
      navGallery: 'ગેલેરી',
      navContact: 'સંપર્ક',
      navOrderCta: '<i class="fab fa-whatsapp" aria-hidden="true"></i> ઓર્ડર કરો',
      btnShareNav: '<i class="fas fa-share-nodes" aria-hidden="true"></i> શેર કરો',
      heroEyebrow: 'ઉમા કુંભણીયા &amp; કોઠી આઈસ્ક્રીમ • બાબરા, ગુજરાત',
      heroLead: 'બાબરામાં ગરમાગરમ તાજા કુંભણીયા અને ભજીયા ખાસ લાલ અને લીલી ચટણી સાથે, ઠંડી છાસ-કોલ્ડ્રિંક્સ અને શ્રદ્ધા કોઠી આઈસ્ક્રીમ દ્વારા સપ્લાય કરાયેલ કોઠી આઈસ્ક્રીમ.',
      heroMetricFresh: 'દરરોજ તાજા ગરમાગરમ બેચ',
      heroCtaMenu: '<i class="fas fa-utensils" aria-hidden="true"></i> મેનુ જુઓ',
      heroCtaVisit: '<i class="fas fa-location-arrow" aria-hidden="true"></i> મુલાકાત લો',
      heroCtaAi: '<i class="fas fa-sparkles" aria-hidden="true"></i> TasteAI ને પૂછો',
      qaCall: 'સીધો કોલ કરો',
      qaWhatsapp: 'વોટ્સએપ કરો',
      qaHours: 'ખુલવાનો સમય',
      qaDirections: 'રસ્તો જુઓ',
      eyebrowSpecialities: 'અમારી વિશેષતાઓ',
      titleSpecialities: 'બાબરામાં અમારી <em>ખાસ વાનગીઓ</em>',
      subtitleSpecialities: 'લાલ અને લીલી ચટણી સાથે ગરમાગરમ ગુજરાતી ભજીયા, ઠંડા પીણાં અને શ્રદ્ધા કોઠી આઈસ્ક્રીમનો કોઠી આઈસ્ક્રીમ.',
      spec1Tag: 'ગરમાગરમ નાસ્તો',
      spec1Title: 'કુંભણીયા અને ભજીયા',
      spec1Desc: 'કુંભણીયા, પટ્ટી મરચા, ભરેલા મરચા, મેથીના ભજીયા, બટેટા પુરી, ફ્રેન્ચ ફ્રાય અને રીંગ ભજીયા લાલ-લીલી ચટણી સાથે.',
      spec2Tag: 'શ્રદ્ધા કોઠી આઈસ્ક્રીમ',
      spec2Title: 'કોઠી આઈસ્ક્રીમ',
      spec2Desc: 'શ્રદ્ધા કોઠી આઈસ્ક્રીમ તરફથી સ્પે. ગોટાળો, માવા બદામ, પાઈનેપલ, અમેરિકન ડ્રાયફ્રુટ, ઉમા સ્પેશિયલ, ચોકલેટ અને સીતાફળ.',
      spec3Tag: 'કેન્ડી અને કોન',
      spec3Title: 'કેન્ડી ફ્લેવર્સ અને કોન',
      spec3Desc: 'માવા મલાઈ, માવા ટોપરા, જાંબુ, ઓરીયો, ચીકુ, સ્ટ્રોબેરી, અમુલ ફ્રોસ્ટિક, રાસબરી અને ક્રિસ્પી કોન.',
      spec4Tag: 'ઠંડા પીણાં',
      spec4Title: 'કોલ્ડ્રિંક્સ અને ઠંડી છાસ',
      spec4Desc: 'ગરમાગરમ ભજીયા સાથે ઠંડી છાસ, સોસીયો, થમ્સઅપ, સ્પ્રાઈટ અને માઝા.',
      popularTitle: 'લોકપ્રિય વાનગીઓ',
      popularSub: 'ગ્રાહકોની સૌથી વધુ પસંદગીની વાનગીઓ',
      popularSeeAll: 'પૂરું મેનુ જુઓ <i class="fas fa-arrow-right" aria-hidden="true"></i>',
      eyebrowMenu: 'સંપૂર્ણ મેનુ',
      titleMenu: 'દરરોજ સાંજે <em>તાજું અને ગરમ</em>',
      subtitleMenu: 'બધી ૨૮ વાનગીઓ જુઓ, કેટેગરી મુજબ શોધો અથવા વોટ્સએપ ઓર્ડર પૂછપરછ તૈયાર કરો.',
      searchPlaceholder: 'મેનુ શોધો (દા.ત. કુંભણીયા, રીંગ ભજીયા, ગોટાળો, ચીકુ, છાસ)...',
      btnAvailFilter: 'માત્ર ઉપલબ્ધ',
      menuSupplierNote: '<i class="fas fa-info-circle" aria-hidden="true"></i> કોઠી આઈસ્ક્રીમ: <strong>શ્રદ્ધા કોઠી આઈસ્ક્રીમ</strong> દ્વારા સપ્લાય • ચટણી: લાલ અને લીલી',
      btnFullMenu: '<i class="fas fa-book-open" aria-hidden="true"></i> સંપૂર્ણ ભાવપત્રક',
      btnDownloadPdf: '<i class="fas fa-download" aria-hidden="true"></i> મેનુ PDF ડાઉનલોડ',
      eyebrowAbout: 'ઉમા કુંભણીયા વિશે',
      titleAbout: 'બાબરામાં અસલી ગુજરાતી ભજીયા અને <em>કોઠી આઈસ્ક્રીમ</em>',
      aboutPara1: '<strong>ઉમા કુંભણીયા</strong> બાબરા, ગુજરાતમાં આવેલી ૧૦૦% શુદ્ધ શાકાહારી ગુજરાતી ભજીયા, નાસ્તા, કોલ્ડ્રિંક્સ અને આઈસ્ક્રીમની દુકાન છે. દરરોજ સાંજે ૪:૦૦ થી રાત્રે ૧૧:૪૫ સુધી અહીં ગરમાગરમ કુંભણીયા અને વિવિધ ભજીયા તાજા તળવામાં આવે છે.',
      aboutPara2: 'અમારા કુંભણીયા, મેથીના ભજીયા, ભરેલા મરચા અને રીંગ ભજીયા લાલ અને લીલી ચટણી સાથે પીરસવામાં આવે છે. સાથે જ <strong>શ્રદ્ધા કોઠી આઈસ્ક્રીમ</strong> દ્વારા સપ્લાય કરાયેલ કોઠી આઈસ્ક્રીમ, ફેમિલી પેક, કેન્ડી, કોન અને ઠંડી છાસ-કોલ્ડ્રિંક્સ મળે છે.',
      aboutPillar1: '૧૦૦% શુદ્ધ શાકાહારી વાનગીઓ',
      aboutPillar2: 'લાલ અને લીલી ચટણી સાથે ગરમાગરમ બેચ',
      aboutPillar3: 'શ્રદ્ધા કોઠી આઈસ્ક્રીમ તરફથી કોઠી આઈસ્ક્રીમ',
      aboutPillar4: 'પાર્સલ અને દુકાને બેસીને માણવાની સુવિધા',
      eyebrowReviews: 'ગ્રાહક પ્રતિભાવ',
      titleReviews: 'ગૂગલ પર <em>રેટિંગ અને રિવ્યુ</em>',
      subtitleReviews: 'ગૂગલ બિઝનેસ પ્રોફાઇલ પરથી અસલી ગ્રાહક પ્રતિભાવો',
      btnWriteReview: '<i class="fab fa-google" aria-hidden="true"></i> ગૂગલ રિવ્યુ જુઓ / લખો',
      eyebrowGallery: 'ફૂડ ગેલેરી',
      titleGallery: 'અમારી વાનગીઓની <em>ઝલક</em>',
      subtitleGallery: 'ફોટો મોટો જોવા માટે ક્લિક કરો',
      eyebrowContact: 'સરનામું અને સંપર્ક',
      titleContact: 'બાબરામાં અમારી <em>મુલાકાત લો</em>',
      subtitleContact: 'દરરોજ સાંજે ૪:૦૦ થી રાત્રે ૧૧:૪૫ સુધી ખુલ્લું',
      contactAddrTitle: 'સરનામું',
      contactPhoneTitle: 'ફોન અને વોટ્સએપ',
      contactHoursTitle: 'ખુલવાનો સમય',
      visitCard2Lead: '<i class="fas fa-route" aria-hidden="true"></i> તમારા લોકેશનથી અંતર જાણો',
      btnFindDistance: '<i class="fas fa-location-crosshairs" aria-hidden="true"></i> અંતર શોધો',
      btnCallUs: '<i class="fas fa-phone-alt" aria-hidden="true"></i> કોલ કરો',
      btnOpenNav: '<i class="fas fa-diamond-turn-right" aria-hidden="true"></i> રસ્તો મેળવો',
      contactFormTitle: 'અમને સંદેશ મોકલો',
      contactFormSub: 'કોઈ પ્રશ્ન કે પ્રતિભાવ હોય તો નીચે સંદેશ લખો.',
      lblFormName: 'તમારું નામ <span class="required">*</span>',
      lblFormPhone: 'મોબાઈલ નંબર <span class="required">*</span>',
      lblFormMsg: 'તમારો સંદેશ <span class="required">*</span>',
      phFormName: 'તમારું પૂરું નામ લખો',
      phFormPhone: '૧૦ આંકડાનો મોબાઈલ નંબર લખો',
      phFormMsg: 'તમારો સંદેશ અહીં લખો...',
      btnSendMsg: '<i class="fas fa-paper-plane" aria-hidden="true"></i> સંદેશ મોકલો',
      footerText: 'બાબરામાં લાલ-લીલી ચટણી સાથે ગરમાગરમ કુંભણીયા અને ભજીયા, ઠંડા પીણાં અને શ્રદ્ધા કોઠી આઈસ્ક્રીમ.',
      footerNavTitle: 'ઝડપી લિંક્સ',
      footerContactTitle: 'દુકાનની વિગત',
      footerCopyright: '© 2026 ઉમા કુંભણીયા, બાબરા. સર્વાધિકાર સુરક્ષિત.',
      shareTitle: '<i class="fas fa-share-nodes" aria-hidden="true"></i> ઉમા કુંભણીયા શેર કરો',
      shareSub: 'બાબરાના ગરમાગરમ કુંભણીયા ભજીયા અને આઈસ્ક્રીમની માહિતી મિત્રો સાથે શેર કરો!',
      copyLinkBtn: 'લિંક કોપી કરો'
    }
  };

  let currentLang = localStorage.getItem('uma_lang') || 'en';

  function applyLanguage(lang) {
    currentLang = lang;
    localStorage.setItem('uma_lang', lang);
    document.documentElement.lang = lang === 'gu' ? 'gu' : 'en';

    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (langTranslations[lang]?.[key]) {
        el.innerHTML = langTranslations[lang][key];
      }
    });

    const searchInput = document.getElementById('menuSearchInput');
    if (searchInput) searchInput.placeholder = langTranslations[lang].searchPlaceholder;

    const nameEl = document.getElementById('name');
    const phoneEl = document.getElementById('phone');
    const msgEl = document.getElementById('message');
    if (nameEl) nameEl.placeholder = langTranslations[lang].phFormName;
    if (phoneEl) phoneEl.placeholder = langTranslations[lang].phFormPhone;
    if (msgEl) msgEl.placeholder = langTranslations[lang].phFormMsg;

    document.querySelectorAll('#langOptEng, #mobileLangOptEng').forEach(o => o.classList.toggle('active', lang === 'en'));
    document.querySelectorAll('#langOptGuj, #mobileLangOptGuj').forEach(o => o.classList.toggle('active', lang === 'gu'));
  }

  function toggleLanguage() {
    applyLanguage(currentLang === 'en' ? 'gu' : 'en');
  }

  document.getElementById('langToggleBtn')?.addEventListener('click', toggleLanguage);
  document.getElementById('mobileLangToggleBtn')?.addEventListener('click', toggleLanguage);
  applyLanguage(currentLang);

  // ------------------------------------------------------------------------
  // 4. Open / Closed IST Status & Scroll Behavior
  // ------------------------------------------------------------------------
  function checkRestaurantStatus() {
    const now = new Date();
    const utc = now.getTime() + now.getTimezoneOffset() * 60000;
    const ist = new Date(utc + 3600000 * 5.5);
    const currentMins = ist.getHours() * 60 + ist.getMinutes();
    const isOpen = currentMins >= 16 * 60 && currentMins <= 23 * 60 + 45;

    const navInd = document.getElementById('navStatusIndicator');
    const navText = document.getElementById('navStatusText');
    const heroPill = document.getElementById('heroLiveStatus');
    const heroLabel = document.getElementById('heroStatusLabel');
    const contactPill = document.getElementById('contactStatusPill');

    if (isOpen) {
      navInd?.classList.remove('closed');
      if (navText) navText.textContent = 'Open Now (Till 11:45 PM)';
      heroPill?.classList.remove('closed');
      if (heroLabel) heroLabel.textContent = 'OPEN NOW • Serving Fresh Until 11:45 PM';
      contactPill?.classList.remove('closed');
      if (contactPill) contactPill.innerHTML = '<span class="status-pulse-dot" aria-hidden="true"></span> Open Now (Till 11:45 PM)';
    } else {
      navInd?.classList.add('closed');
      if (navText) navText.textContent = 'Opens 4:00 PM';
      heroPill?.classList.add('closed');
      if (heroLabel) heroLabel.textContent = 'CLOSED NOW • Opens Daily at 4:00 PM IST';
      contactPill?.classList.add('closed');
      if (contactPill) contactPill.innerHTML = '<span class="status-pulse-dot" aria-hidden="true"></span> Opens Daily at 4:00 PM';
    }
  }

  checkRestaurantStatus();
  setInterval(checkRestaurantStatus, 60000);

  // Scroll Progress, Sticky Navbar, Scrollspy
  const navbar = document.getElementById('navbar');
  const scrollProgress = document.getElementById('scrollProgress');
  const scrollBtn = document.getElementById('scrollTop');
  const navLinks = document.querySelectorAll('.nav-link');
  const sections = document.querySelectorAll('main section[id]');
  let scrollTicking = false;

  window.addEventListener('scroll', () => {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY;
      const docH = document.documentElement.scrollHeight - window.innerHeight;
      if (scrollProgress) scrollProgress.style.width = `${(y / (docH || 1)) * 100}%`;
      if (navbar) navbar.classList.toggle('scrolled', y > 30);
      if (scrollBtn) scrollBtn.classList.toggle('visible', y > 380);

      let currentSection = 'home';
      sections.forEach(sec => {
        if (y >= sec.offsetTop - 110) currentSection = sec.id;
      });
      navLinks.forEach(link => {
        link.classList.toggle('active', link.getAttribute('href') === `#${currentSection}`);
      });

      scrollTicking = false;
    });
  }, { passive: true });

  scrollBtn?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  // Scroll reveal observer with subtle grid stagger
  const revealItems = document.querySelectorAll('.reveal-item');
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isTouchDevice = window.matchMedia('(hover: none), (pointer: coarse)').matches;

  revealItems.forEach((el, idx) => {
    const parent = el.parentElement;
    if (parent && (parent.classList.contains('specialities-grid') || parent.classList.contains('gallery-grid') || parent.classList.contains('popular-grid'))) {
      const siblingIndex = Array.from(parent.children).indexOf(el);
      el.style.transitionDelay = `${Math.min(siblingIndex, 9) * 60}ms`;
    } else if (idx === 0) {
      el.style.transitionDelay = '0ms';
    }
  });

  if (!prefersReducedMotion && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('revealed');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });
    revealItems.forEach(el => observer.observe(el));
  } else {
    revealItems.forEach(el => el.classList.add('revealed'));
  }

  // Custom Luxury Cursor System (Desktop Non-Touch Only)
  const cursorDot = document.getElementById('cursorDot');
  const cursorRing = document.getElementById('cursorRing');
  if (!isTouchDevice && !prefersReducedMotion && cursorDot && cursorRing) {
    let mouseX = -100, mouseY = -100;
    let prevMouseX = -100, prevMouseY = -100;
    let ringX = -100, ringY = -100;
    let currentDotScale = 1, targetDotScale = 1;
    let isInitialized = false;
    let isAnimating = false;
    let cursorIdleTimer = null;

    document.body.classList.add('cursor-active');

    function animateCursorSystem() {
      if (!isAnimating) return;
      if (isInitialized) {
        const dx = mouseX - prevMouseX;
        const dy = mouseY - prevMouseY;
        const speed = Math.sqrt(dx * dx + dy * dy);
        targetDotScale = 1 + Math.min(speed * 0.07, 1.3);
        currentDotScale += (targetDotScale - currentDotScale) * 0.18;
        cursorDot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) scale(${currentDotScale.toFixed(3)})`;
        prevMouseX = mouseX;
        prevMouseY = mouseY;

        ringX += (mouseX - ringX) * 0.16;
        ringY += (mouseY - ringY) * 0.16;
        cursorRing.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`;
      }
      requestAnimationFrame(animateCursorSystem);
    }

    window.addEventListener('mousemove', (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (!isInitialized) {
        ringX = mouseX;
        ringY = mouseY;
        prevMouseX = mouseX;
        prevMouseY = mouseY;
        isInitialized = true;
      }
      clearTimeout(cursorIdleTimer);
      if (!isAnimating) {
        isAnimating = true;
        requestAnimationFrame(animateCursorSystem);
      }
      cursorIdleTimer = setTimeout(() => {
        isAnimating = false;
      }, 2000);
    }, { passive: true });

    const interactiveSelector = 'a, button, input, textarea, select, .menu-card, .speciality-card, .popular-mini-card, .gallery-card, .quick-item, .tab-btn, .variant-chip, .mode-choice-btn, .qty-stepper-btn, .concierge-floating-toggle, .floating-whatsapp-btn, .mobile-nav-toggle';
    document.addEventListener('mouseover', (e) => {
      if (e.target.closest(interactiveSelector)) {
        cursorRing.classList.add('cursor-hidden');
        cursorDot.classList.add('cursor-hidden');
        document.body.classList.add('cursor-item-hover');
      }
    });
    document.addEventListener('mouseout', (e) => {
      if (e.target.closest(interactiveSelector)) {
        cursorRing.classList.remove('cursor-hidden');
        cursorDot.classList.remove('cursor-hidden');
        document.body.classList.remove('cursor-item-hover');
      }
    });
    document.addEventListener('mousedown', () => cursorRing.classList.add('clicking'));
    document.addEventListener('mouseup', () => cursorRing.classList.remove('clicking'));
    document.addEventListener('mouseleave', () => {
      cursorDot.style.opacity = '0';
      cursorRing.style.opacity = '0';
    });
    document.addEventListener('mouseenter', () => {
      cursorDot.style.opacity = '1';
      cursorRing.style.opacity = '1';
    });
  }

  // Magnetic Button Pull Effect (Desktop Non-Touch Only)
  if (!isTouchDevice && !prefersReducedMotion) {
    document.querySelectorAll('.magnetic-btn').forEach(btn => {
      btn.addEventListener('mousemove', (e) => {
        const rect = btn.getBoundingClientRect();
        const x = e.clientX - (rect.left + rect.width / 2);
        const y = e.clientY - (rect.top + rect.height / 2);
        btn.style.transform = `translate3d(${(x * 0.2).toFixed(1)}px, ${(y * 0.2).toFixed(1)}px, 0)`;
      });
      btn.addEventListener('mouseleave', () => {
        btn.style.transform = 'translate3d(0, 0, 0)';
      });
    });
  }

  // Mobile Drawer
  const mobileNavToggle = document.getElementById('mobileNavToggle');
  const mobileDrawer = document.getElementById('mobileDrawer');
  const drawerOverlay = document.getElementById('drawerOverlay');
  const drawerClose = document.getElementById('drawerClose');

  function setDrawerOpen(open) {
    if (!mobileDrawer || !mobileNavToggle) return;
    mobileDrawer.classList.toggle('open', open);
    mobileNavToggle.classList.toggle('open', open);
    mobileNavToggle.setAttribute('aria-expanded', String(open));
    mobileDrawer.setAttribute('aria-hidden', String(!open));
    document.body.style.overflow = open ? 'hidden' : '';
  }

  mobileNavToggle?.addEventListener('click', () => {
    setDrawerOpen(!mobileDrawer.classList.contains('open'));
  });
  drawerOverlay?.addEventListener('click', () => setDrawerOpen(false));
  drawerClose?.addEventListener('click', () => setDrawerOpen(false));
  document.querySelectorAll('.drawer-link').forEach(link => {
    link.addEventListener('click', () => setDrawerOpen(false));
  });

  // ------------------------------------------------------------------------
  // 5. WhatsApp Order Inquiry Cart
  // ------------------------------------------------------------------------
  let cart = [];
  try {
    cart = JSON.parse(localStorage.getItem('uma_order_cart_v1') || '[]');
    if (!Array.isArray(cart)) cart = [];
  } catch (err) {
    console.warn('[Cart] Reset invalid stored cart:', err?.message || err);
    cart = [];
  }

  const orderCartDrawer = document.getElementById('orderCartDrawer');
  const cartItemsContainer = document.getElementById('cartItemsContainer');
  const cartSubtotalValue = document.getElementById('cartSubtotalValue');
  const navCartBadge = document.getElementById('navCartBadge');
  const menuCartCount = document.getElementById('menuCartCount');

  function saveCart() {
    try {
      localStorage.setItem('uma_order_cart_v1', JSON.stringify(cart));
    } catch (err) {
      console.warn('[Cart] Unable to persist cart in localStorage:', err?.message || err);
    }
    updateCartUI();
  }

  function addToCart(item, variant, qty = 1) {
    if (!item || item.available === false) {
      showToast('This item is currently unavailable.');
      return;
    }
    const safeQty = Math.max(1, Math.min(99, parseInt(qty, 10) || 1));
    const chosen = variant || (item.variants && item.variants[0]) || { label: item.portion || 'Standard', price: item.price };
    const key = `${item.id}::${chosen.label}`;
    const existing = cart.find(c => c.key === key);
    if (existing) {
      existing.qty += safeQty;
    } else {
      cart.push({
        key,
        id: item.id,
        name: item.name,
        english_name: item.english_name,
        variant: chosen.label,
        price: chosen.price,
        qty: safeQty
      });
    }
    saveCart();
    const qtyText = safeQty > 1 ? ` × ${safeQty}` : '';
    showToast(`Added ${item.english_name} (${chosen.label}${qtyText}) to order inquiry`);
  }

  function updateCartQty(key, delta) {
    const idx = cart.findIndex(c => c.key === key);
    if (idx === -1) return;
    cart[idx].qty += delta;
    if (cart[idx].qty <= 0) {
      cart.splice(idx, 1);
    }
    saveCart();
  }

  function updateCartUI() {
    const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

    if (navCartBadge) {
      navCartBadge.textContent = String(totalQty);
      navCartBadge.classList.toggle('visible', totalQty > 0);
    }
    if (menuCartCount) menuCartCount.textContent = String(totalQty);
    if (cartSubtotalValue) cartSubtotalValue.textContent = `₹${subtotal}`;

    if (!cartItemsContainer) return;
    if (cart.length === 0) {
      cartItemsContainer.innerHTML = `
        <div class="cart-empty">
          <i class="fas fa-bag-shopping" style="font-size:2rem;color:var(--gold-primary);margin-bottom:10px;"></i>
          <p><strong>Your inquiry list is empty</strong></p>
          <p style="font-size:0.84rem;margin-top:6px;">Add bhajiya, Kothi ice creams, or cold drinks from the menu to send a WhatsApp inquiry.</p>
        </div>`;
      return;
    }

    cartItemsContainer.innerHTML = cart.map(item => `
      <div class="cart-item-row">
        <div class="cart-item-info">
          <h4>${escapeHtml(item.name)} <small style="font-weight:500;">(${escapeHtml(item.english_name)})</small></h4>
          <span>${escapeHtml(item.variant)} • ₹${item.price} each = <strong>₹${item.price * item.qty}</strong></span>
        </div>
        <div class="cart-qty-controls">
          <button type="button" class="qty-btn" data-cart-dec="${escapeHtml(item.key)}" aria-label="Decrease quantity">−</button>
          <span>${item.qty}</span>
          <button type="button" class="qty-btn" data-cart-inc="${escapeHtml(item.key)}" aria-label="Increase quantity">+</button>
          <button type="button" class="qty-btn" data-cart-rem="${escapeHtml(item.key)}" aria-label="Remove item" title="Remove"><i class="fas fa-trash-can" style="font-size:0.7rem;"></i></button>
        </div>
      </div>
    `).join('');
  }

  function setCartOpen(open) {
    if (!orderCartDrawer) return;
    orderCartDrawer.classList.toggle('open', open);
    orderCartDrawer.setAttribute('aria-hidden', String(!open));
    document.body.style.overflow = open ? 'hidden' : '';
  }

  cartItemsContainer?.addEventListener('click', (e) => {
    const dec = e.target.closest('[data-cart-dec]')?.getAttribute('data-cart-dec');
    const inc = e.target.closest('[data-cart-inc]')?.getAttribute('data-cart-inc');
    const rem = e.target.closest('[data-cart-rem]')?.getAttribute('data-cart-rem');
    if (dec) updateCartQty(dec, -1);
    else if (inc) updateCartQty(inc, 1);
    else if (rem) {
      cart = cart.filter(c => c.key !== rem);
      saveCart();
    }
  });

  document.getElementById('navCartBtn')?.addEventListener('click', () => setCartOpen(true));
  document.getElementById('openOrderCartBtn')?.addEventListener('click', () => setCartOpen(true));
  document.getElementById('closeCartDrawer')?.addEventListener('click', () => setCartOpen(false));
  document.getElementById('cartOverlay')?.addEventListener('click', () => setCartOpen(false));
  document.getElementById('clearCartBtn')?.addEventListener('click', () => {
    cart = [];
    saveCart();
  });

  document.getElementById('sendCartWhatsappBtn')?.addEventListener('click', () => {
    if (cart.length === 0) {
      showToast('Please add at least one menu item first.');
      return;
    }
    const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
    const lines = cart.map(i => `• ${i.name} (${i.english_name}) [${i.variant}] × ${i.qty} = ₹${i.price * i.qty}`);
    const message = [
      'Hello UMA Kumbhaniya,',
      'I would like to enquire about placing this takeaway order:',
      '',
      ...lines,
      '',
      `Estimated Subtotal: ₹${subtotal}`,
      '(Please confirm availability and pickup time.)'
    ].join('\n');

    window.open(`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
  });

  document.getElementById('navOrderBtn')?.addEventListener('click', (e) => {
    if (cart.length > 0) {
      e.preventDefault();
      setCartOpen(true);
    }
  });

  updateCartUI();

  // ------------------------------------------------------------------------
  // 6. Menu Rendering, Search, Filtering & Dish Detail Modal
  // ------------------------------------------------------------------------
  const menuGrid = document.getElementById('menuGrid');
  const popularGrid = document.getElementById('popularGrid');
  const categoryTabs = document.querySelectorAll('.category-tabs .tab-btn');
  const menuSearchInput = document.getElementById('menuSearchInput');
  const searchClear = document.getElementById('searchClear');
  const availabilityFilterBtn = document.getElementById('availabilityFilterBtn');
  const searchResultCount = document.getElementById('searchResultCount');
  const menuEmptyState = document.getElementById('menuEmptyState');
  const resetSearchBtn = document.getElementById('resetSearchBtn');
  const viewMoreBtn = document.getElementById('viewMoreBtn');

  let activeCategory = 'all';
  let availableOnly = false;
  let showAllMenu = false;

  function updateCategoryCounts() {
    const countAll = document.getElementById('countAll');
    const countBhajiya = document.getElementById('countBhajiya');
    const countIcecream = document.getElementById('countIcecream');
    const countDrinks = document.getElementById('countDrinks');
    if (countAll) countAll.textContent = String(menuItems.length);
    if (countBhajiya) countBhajiya.textContent = String(menuItems.filter(i => i.category_key === 'bhajiya').length);
    if (countIcecream) countIcecream.textContent = String(menuItems.filter(i => i.category_key === 'ice-cream').length);
    if (countDrinks) countDrinks.textContent = String(menuItems.filter(i => i.category_key === 'drinks').length);
  }

  function renderDishThumb(item, className = 'menu-card-img') {
    if (!item.image) {
      return `
        <div class="menu-placeholder-thumb" aria-label="${escapeHtml(item.english_name)} placeholder">
          <i class="fas fa-utensils" aria-hidden="true"></i>
          <span>${escapeHtml(item.category)}</span>
        </div>`;
    }
    return `
      <picture>
        ${item.webp ? `<source srcset="${escapeHtml(item.webp)}" type="image/webp" />` : ''}
        <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.english_name)}" class="${className}" width="84" height="84" loading="lazy" decoding="async" />
      </picture>`;
  }

  function formatCardPrice(item) {
    const variants = Array.isArray(item.variants) ? item.variants : [];
    if (item.category_key === 'ice-cream' && variants.length > 1) {
      const scoop = variants[0];
      const kgPack = variants.find(v => /1\s*kg/i.test(v.label)) || variants[variants.length - 1];
      return {
        priceText: `₹${scoop.price} / Scoop | ₹${kgPack.price} / 1 kg`,
        portionText: 'Scoop or Weight Pack'
      };
    }
    return {
      priceText: item.price_display || `₹${item.price}`,
      portionText: item.portion || ''
    };
  }

  function renderPopularItems() {
    if (!popularGrid) return;
    const picks = menuItems.filter(i => i.popular && i.available !== false).slice(0, 4);
    popularGrid.innerHTML = picks.map(item => {
      const isIceCreamMulti = item.category_key === 'ice-cream' && item.variants?.length > 1;
      const popularPrice = isIceCreamMulti
        ? formatCardPrice(item).priceText
        : `₹${item.price} / ${escapeHtml(item.portion)}`;
      return `
      <article class="popular-mini-card" data-open-dish="${escapeHtml(item.id)}" tabindex="0" role="button" aria-label="View ${escapeHtml(item.english_name)}">
        ${item.image ? `<picture>${item.webp ? `<source srcset="${escapeHtml(item.webp)}" type="image/webp" />` : ''}<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.english_name)}" width="58" height="58" loading="lazy" decoding="async" /></picture>` : ''}
        <div>
          <h4 lang="gu">${escapeHtml(item.name)}</h4>
          <span>${escapeHtml(item.english_name)}</span>
          <strong>${escapeHtml(popularPrice)}</strong>
        </div>
      </article>`;
    }).join('');
  }

  function normalizePhonetic(str) {
    return (str || '')
      .toLowerCase()
      .trim()
      .replace(/[^\w\s\u0A80-\u0AFF]/g, ' ')
      .replace(/ch+/g, 'ch')
      .replace(/hh+/g, 'h')
      .replace(/aa+/g, 'a')
      .replace(/ee+/g, 'i')
      .replace(/oo+/g, 'u')
      .replace(/w/g, 'v')
      .replace(/sh/g, 's')
      .replace(/z/g, 'j')
      .replace(/ph/g, 'f')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function matchesMenuQuery(item, rawQuery) {
    const q = (rawQuery || '').toLowerCase().trim();
    if (!q) return true;
    const haystack = `${item.name} ${item.english_name} ${item.category} ${item.description} ${item.keywords || ''} ${item.price_display}`.toLowerCase();
    if (haystack.includes(q)) return true;
    const qNorm = normalizePhonetic(q);
    return normalizePhonetic(haystack).includes(qNorm);
  }

  function renderMenuGrid() {
    if (!menuGrid) return;
    const query = menuSearchInput ? menuSearchInput.value.trim() : '';

    const filtered = menuItems.filter(item => {
      const catMatch = query.length > 0 || activeCategory === 'all' || item.category_key === activeCategory;
      const availMatch = !availableOnly || item.available !== false;
      const queryMatch = matchesMenuQuery(item, query);
      return catMatch && availMatch && queryMatch;
    });

    const limit = showAllMenu || query.length > 0 || activeCategory !== 'all' ? filtered.length : 12;
    const visibleItems = filtered.slice(0, limit);

    if (menuEmptyState) {
      menuEmptyState.style.display = filtered.length === 0 ? 'block' : 'none';
    }

    if (searchResultCount) {
      searchResultCount.textContent = filtered.length === 0
        ? 'No matching items found'
        : `Showing ${visibleItems.length} of ${filtered.length} menu item${filtered.length === 1 ? '' : 's'}`;
    }

    if (viewMoreBtn) {
      const hasMore = filtered.length > 12 && query.length === 0 && activeCategory === 'all';
      viewMoreBtn.style.display = hasMore ? 'inline-flex' : 'none';
      viewMoreBtn.innerHTML = showAllMenu
        ? '<i class="fas fa-chevron-up" aria-hidden="true"></i> Show Less'
        : `<i class="fas fa-chevron-down" aria-hidden="true"></i> Show All ${filtered.length} Items`;
    }

    menuGrid.innerHTML = visibleItems.map((item, idx) => {
      const isAvail = item.available !== false;
      const delayMs = Math.min(idx, 11) * 40;
      const { priceText, portionText } = formatCardPrice(item);
      return `
        <article class="menu-card ${isAvail ? '' : 'is-unavailable'}" style="animation-delay: ${delayMs}ms;">
          <div class="menu-card-top">
            <div class="menu-card-thumb">${renderDishThumb(item)}</div>
            <div class="menu-card-main">
              <div class="menu-badges-row">
                <span class="veg-mark" title="Pure Vegetarian" aria-label="Pure Vegetarian"><span></span></span>
                ${item.signature ? '<span class="badge-tag badge-signature">Signature</span>' : ''}
                ${item.popular && isAvail ? '<span class="badge-tag badge-popular">Popular</span>' : ''}
                ${!isAvail ? '<span class="badge-tag badge-unavailable">Currently Unavailable</span>' : ''}
              </div>
              <h3 class="menu-card-title" lang="gu">${escapeHtml(item.name)}</h3>
              <p class="menu-card-en">${escapeHtml(item.english_name)}</p>
              <span class="menu-price">${escapeHtml(priceText)}</span>
            </div>
          </div>
          <p class="menu-card-desc">${escapeHtml(item.description)}</p>
          <div class="menu-card-bottom">
            <span class="menu-portion">${escapeHtml(portionText)}</span>
            <div class="menu-card-btns">
              <button type="button" class="btn btn-outline btn-sm" data-open-dish="${escapeHtml(item.id)}">Details</button>
              <button type="button" class="btn btn-primary btn-sm" data-quick-add="${escapeHtml(item.id)}" ${isAvail ? '' : 'disabled'}>
                ${isAvail ? '+ Add' : 'Unavailable'}
              </button>
            </div>
          </div>
        </article>`;
    }).join('');
  }

  // Dish Detail Modal
  const dishDetailModal = document.getElementById('dishDetailModal');
  const dishDetailMedia = document.getElementById('dishDetailMedia');
  const dishDetailBadges = document.getElementById('dishDetailBadges');
  const dishDetailHeading = document.getElementById('dishDetailHeading');
  const dishDetailEn = document.getElementById('dishDetailEn');
  const dishDetailDesc = document.getElementById('dishDetailDesc');
  const dishVariantSelector = document.getElementById('dishVariantSelector');
  const dishDetailPrice = document.getElementById('dishDetailPrice');
  const dishDetailAddBtn = document.getElementById('dishDetailAddBtn');

  let activeModalItem = null;
  let activeModalVariant = null;
  let activeOrderState = {
    type: 'count', // 'weight' (bhajiya), 'icecream' (scoop|weight), 'count' (candies/cones/drinks)
    grams: 100,
    iceCreamMode: 'scoop',
    weightVariantIdx: 1,
    qty: 1
  };

  function formatWeightLabel(grams) {
    if (grams >= 1000 && grams % 1000 === 0) {
      return `${grams / 1000} kg`;
    }
    return `${grams} gm`;
  }

  function syncDishSelectionState() {
    if (!activeModalItem) return;
    const isAvail = activeModalItem.available !== false;
    const variants = activeModalItem.variants && activeModalItem.variants.length > 0
      ? activeModalItem.variants
      : [{ label: activeModalItem.portion || 'Standard', price: activeModalItem.price }];

    let unitPrice = activeModalItem.price;
    let label = activeModalItem.portion || 'Standard';
    let qty = activeOrderState.qty;

    if (activeOrderState.type === 'weight') {
      const grams = Math.max(50, Math.min(5000, activeOrderState.grams));
      activeOrderState.grams = grams;
      unitPrice = Math.round((grams / 100) * activeModalItem.price);
      label = formatWeightLabel(grams);
      qty = activeOrderState.qty;
    } else if (activeOrderState.type === 'icecream') {
      if (activeOrderState.iceCreamMode === 'scoop') {
        const scoopVariant = variants[0];
        unitPrice = scoopVariant.price;
        label = 'By Scoop (Cup)';
      } else {
        const weightVariants = variants.slice(1);
        const chosenWeight = weightVariants[activeOrderState.weightVariantIdx] || weightVariants[0] || variants[0];
        unitPrice = chosenWeight.price;
        label = `${chosenWeight.label} (By Weight)`;
      }
    } else {
      const single = variants[0];
      unitPrice = single.price;
      label = single.label;
    }

    activeModalVariant = { label, price: unitPrice };
    const total = unitPrice * qty;

    if (dishDetailPrice) {
      if (activeOrderState.type === 'weight') {
        dishDetailPrice.textContent = qty > 1
          ? `₹${total} (${qty} × ${label} @ ₹${unitPrice})`
          : `₹${total} (${label})`;
      } else {
        dishDetailPrice.textContent = qty > 1
          ? `₹${total} (${qty} × ₹${unitPrice} • ${label})`
          : `₹${total} (${label})`;
      }
    }

    if (dishDetailAddBtn) {
      dishDetailAddBtn.disabled = !isAvail;
      dishDetailAddBtn.innerHTML = isAvail
        ? `<i class="fas fa-plus" aria-hidden="true"></i> Add to Cart — ₹${total}`
        : 'Currently Unavailable';
    }
  }

  function renderDishOrderControls() {
    if (!dishVariantSelector || !activeModalItem) return;
    const item = activeModalItem;
    const isAvail = item.available !== false;
    if (!isAvail) {
      dishVariantSelector.innerHTML = '';
      syncDishSelectionState();
      return;
    }

    const variants = item.variants && item.variants.length > 0
      ? item.variants
      : [{ label: item.portion || 'Standard', price: item.price }];

    if (activeOrderState.type === 'weight') {
      const presets = [100, 200, 250, 500, 1000];
      const presetBtns = presets.map(g => {
        const price = Math.round((g / 100) * item.price);
        return `<button type="button" class="variant-chip ${activeOrderState.grams === g ? 'active' : ''}" data-weight-grams="${g}">${formatWeightLabel(g)} — ₹${price}</button>`;
      }).join('');

      dishVariantSelector.innerHTML = `
        <div class="order-option-group">
          <span class="order-option-label">1. Select Weight <span lang="gu">(વજન પસંદ કરો)</span>:</span>
          <div class="variant-chips-wrap">${presetBtns}</div>
        </div>
        <div class="order-option-group">
          <span class="order-option-label">Custom Weight (50 gm steps) &amp; Packs:</span>
          <div class="qty-stepper-row">
            <div class="qty-stepper-box">
              <button type="button" class="qty-stepper-btn" data-grams-delta="-50" aria-label="Decrease weight by 50 grams">−</button>
              <input type="number" class="qty-stepper-input" id="customGramsInput" min="50" max="5000" step="50" value="${activeOrderState.grams}" aria-label="Weight in grams" />
              <button type="button" class="qty-stepper-btn" data-grams-delta="50" aria-label="Increase weight by 50 grams">+</button>
            </div>
            <span class="qty-unit-label">grams</span>
            <div class="qty-stepper-box" style="margin-left:auto;">
              <button type="button" class="qty-stepper-btn" data-qty-delta="-1" aria-label="Decrease packs">−</button>
              <input type="number" class="qty-stepper-input" id="modalQtyInput" min="1" max="99" value="${activeOrderState.qty}" aria-label="Number of packs" />
              <button type="button" class="qty-stepper-btn" data-qty-delta="1" aria-label="Increase packs">+</button>
            </div>
            <span class="qty-unit-label">pack(s)</span>
          </div>
        </div>
      `;
    } else if (activeOrderState.type === 'icecream') {
      const scoopVariant = variants[0];
      const weightVariants = variants.slice(1);
      const isScoop = activeOrderState.iceCreamMode === 'scoop';

      const weightChips = !isScoop
        ? `<div class="order-option-group">
            <span class="order-option-label">Select Weight Pack:</span>
            <div class="variant-chips-wrap">
              ${weightVariants.map((v, idx) => `
                <button type="button" class="variant-chip ${activeOrderState.weightVariantIdx === idx ? 'active' : ''}" data-ic-weight-idx="${idx}">
                  ${escapeHtml(v.label)} — ₹${v.price}
                </button>`).join('')}
            </div>
          </div>`
        : `<p class="qty-unit-label">Rate: <strong>₹${scoopVariant.price}</strong> per Scoop / Cup</p>`;

      const qtyTitle = isScoop ? 'How many Scoops? <span lang="gu">(કેટલા સ્કૂપ?)</span>' : 'How many Weight Packs?';

      dishVariantSelector.innerHTML = `
        <div class="order-option-group">
          <span class="order-option-label">Choose Option:</span>
          <div class="icecream-mode-tabs">
            <button type="button" class="mode-choice-btn ${isScoop ? 'active' : ''}" data-ic-mode="scoop">
              <i class="fas fa-ice-cream" aria-hidden="true"></i> By Scoop
            </button>
            <button type="button" class="mode-choice-btn ${!isScoop ? 'active' : ''}" data-ic-mode="weight">
              <i class="fas fa-scale-balanced" aria-hidden="true"></i> By Weight
            </button>
          </div>
        </div>
        ${weightChips}
        <div class="order-option-group">
          <span class="order-option-label">${qtyTitle}</span>
          <div class="qty-stepper-row">
            <div class="qty-stepper-box">
              <button type="button" class="qty-stepper-btn" data-qty-delta="-1" aria-label="Decrease quantity">−</button>
              <input type="number" class="qty-stepper-input" id="modalQtyInput" min="1" max="99" value="${activeOrderState.qty}" aria-label="Quantity" />
              <button type="button" class="qty-stepper-btn" data-qty-delta="1" aria-label="Increase quantity">+</button>
            </div>
          </div>
        </div>
      `;
    } else {
      const single = variants[0];

      dishVariantSelector.innerHTML = `
        <div class="order-option-group">
          <span class="order-option-label">How many items? <span lang="gu">(કેટલા નંગ?)</span> — ₹${single.price} / ${escapeHtml(single.label)}</span>
          <div class="qty-stepper-row">
            <div class="qty-stepper-box">
              <button type="button" class="qty-stepper-btn" data-qty-delta="-1" aria-label="Decrease items">−</button>
              <input type="number" class="qty-stepper-input" id="modalQtyInput" min="1" max="99" value="${activeOrderState.qty}" aria-label="Number of items" />
              <button type="button" class="qty-stepper-btn" data-qty-delta="1" aria-label="Increase items">+</button>
            </div>
          </div>
        </div>
      `;
    }

    syncDishSelectionState();
  }

  function openDishDetail(itemId) {
    const item = menuItems.find(m => m.id === itemId);
    if (!item || !dishDetailModal) return;
    activeModalItem = item;
    const variants = item.variants && item.variants.length > 0
      ? item.variants
      : [{ label: item.portion || 'Standard', price: item.price }];

    if (item.category_key === 'bhajiya') {
      activeOrderState = { type: 'weight', grams: 100, iceCreamMode: 'scoop', weightVariantIdx: 0, qty: 1 };
    } else if (item.category_key === 'ice-cream' && variants.length > 1) {
      activeOrderState = { type: 'icecream', grams: 100, iceCreamMode: 'scoop', weightVariantIdx: 0, qty: 1 };
    } else {
      activeOrderState = { type: 'count', grams: 100, iceCreamMode: 'scoop', weightVariantIdx: 0, qty: 1 };
    }

    if (dishDetailMedia) dishDetailMedia.innerHTML = renderDishThumb(item);
    if (dishDetailHeading) dishDetailHeading.textContent = item.name;
    if (dishDetailEn) dishDetailEn.textContent = item.english_name;
    if (dishDetailDesc) dishDetailDesc.textContent = item.description;

    const isAvail = item.available !== false;
    if (dishDetailBadges) {
      dishDetailBadges.innerHTML = `
        <span class="veg-mark" title="Pure Vegetarian"><span></span></span>
        <span class="badge-tag badge-signature">${escapeHtml(item.category)}</span>
        ${item.popular && isAvail ? '<span class="badge-tag badge-popular">Popular</span>' : ''}
        ${!isAvail ? '<span class="badge-tag badge-unavailable">Currently Unavailable</span>' : ''}
      `;
    }

    renderDishOrderControls();

    dishDetailModal.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  dishVariantSelector?.addEventListener('click', (e) => {
    if (!activeModalItem) return;

    const gramsChip = e.target.closest('[data-weight-grams]');
    if (gramsChip) {
      activeOrderState.grams = parseInt(gramsChip.getAttribute('data-weight-grams'), 10) || 100;
      renderDishOrderControls();
      return;
    }

    const gramsDeltaBtn = e.target.closest('[data-grams-delta]');
    if (gramsDeltaBtn) {
      const delta = parseInt(gramsDeltaBtn.getAttribute('data-grams-delta'), 10) || 0;
      activeOrderState.grams = Math.max(50, Math.min(5000, activeOrderState.grams + delta));
      renderDishOrderControls();
      return;
    }

    const icModeBtn = e.target.closest('[data-ic-mode]');
    if (icModeBtn) {
      activeOrderState.iceCreamMode = icModeBtn.getAttribute('data-ic-mode') === 'weight' ? 'weight' : 'scoop';
      activeOrderState.qty = 1;
      renderDishOrderControls();
      return;
    }

    const icWeightChip = e.target.closest('[data-ic-weight-idx]');
    if (icWeightChip) {
      activeOrderState.weightVariantIdx = parseInt(icWeightChip.getAttribute('data-ic-weight-idx'), 10) || 0;
      renderDishOrderControls();
      return;
    }

    const qtyDeltaBtn = e.target.closest('[data-qty-delta]');
    if (qtyDeltaBtn) {
      const delta = parseInt(qtyDeltaBtn.getAttribute('data-qty-delta'), 10) || 0;
      activeOrderState.qty = Math.max(1, Math.min(99, activeOrderState.qty + delta));
      renderDishOrderControls();
    }
  });

  dishVariantSelector?.addEventListener('input', (e) => {
    if (e.target.id === 'customGramsInput') {
      const val = parseInt(e.target.value, 10);
      if (!isNaN(val) && val >= 50) {
        activeOrderState.grams = Math.min(5000, val);
        syncDishSelectionState();
      }
    } else if (e.target.id === 'modalQtyInput') {
      const val = parseInt(e.target.value, 10);
      if (!isNaN(val) && val >= 1) {
        activeOrderState.qty = Math.min(99, val);
        syncDishSelectionState();
      }
    }
  });

  dishDetailAddBtn?.addEventListener('click', () => {
    if (activeModalItem) {
      addToCart(activeModalItem, activeModalVariant, activeOrderState.qty);
      dishDetailModal?.classList.remove('open');
      document.body.style.overflow = '';
    }
  });

  document.getElementById('closeDishDetailModal')?.addEventListener('click', () => {
    dishDetailModal?.classList.remove('open');
    document.body.style.overflow = '';
  });
  dishDetailModal?.addEventListener('click', (e) => {
    if (e.target === dishDetailModal) {
      dishDetailModal.classList.remove('open');
      document.body.style.overflow = '';
    }
  });

  // Event delegation for Menu & Popular grids
  document.addEventListener('click', (e) => {
    const addBtn = e.target.closest('[data-quick-add]');
    if (addBtn) {
      const id = addBtn.getAttribute('data-quick-add');
      const item = menuItems.find(m => m.id === id);
      if (item && item.available !== false) {
        openDishDetail(item.id);
      } else if (item) {
        showToast('This item is currently unavailable.');
      }
      return;
    }
    const openBtn = e.target.closest('[data-open-dish]');
    if (openBtn) {
      openDishDetail(openBtn.getAttribute('data-open-dish'));
    }
  });

  categoryTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      categoryTabs.forEach(t => {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');
      activeCategory = tab.getAttribute('data-category') || 'all';
      renderMenuGrid();
    });
  });

  if (menuSearchInput) {
    let searchTimer;
    menuSearchInput.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        searchClear?.classList.toggle('visible', menuSearchInput.value.length > 0);
        renderMenuGrid();
      }, 140);
    });
  }

  searchClear?.addEventListener('click', () => {
    if (menuSearchInput) menuSearchInput.value = '';
    searchClear.classList.remove('visible');
    renderMenuGrid();
  });

  availabilityFilterBtn?.addEventListener('click', () => {
    availableOnly = !availableOnly;
    availabilityFilterBtn.setAttribute('aria-pressed', String(availableOnly));
    renderMenuGrid();
  });

  resetSearchBtn?.addEventListener('click', () => {
    if (menuSearchInput) menuSearchInput.value = '';
    searchClear?.classList.remove('visible');
    activeCategory = 'all';
    availableOnly = false;
    availabilityFilterBtn?.setAttribute('aria-pressed', 'false');
    categoryTabs.forEach(t => {
      const isAll = t.getAttribute('data-category') === 'all';
      t.classList.toggle('active', isAll);
      t.setAttribute('aria-selected', String(isAll));
    });
    renderMenuGrid();
  });

  viewMoreBtn?.addEventListener('click', () => {
    showAllMenu = !showAllMenu;
    renderMenuGrid();
  });

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (menuSearchInput) {
        menuSearchInput.focus();
        menuSearchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  });

  updateCategoryCounts();
  renderPopularItems();
  renderMenuGrid();

  // ------------------------------------------------------------------------
  // 7. Complete Price List Modal & PDF Menu Generator
  // ------------------------------------------------------------------------
  const menuModal = document.getElementById('menuModal');
  const modalMenuContent = document.getElementById('modalMenuContent');

  function buildFullMenuModal() {
    if (!modalMenuContent) return;
    const grouped = new Map();
    menuItems.forEach(item => {
      if (!grouped.has(item.category)) grouped.set(item.category, []);
      grouped.get(item.category).push(item);
    });

    let html = '';
    grouped.forEach((items, cat) => {
      html += `<div class="modal-category"><h4>${escapeHtml(cat)}</h4>`;
      items.forEach(item => {
        const statusNote = item.available === false ? ' <span class="badge-tag badge-unavailable">Currently Unavailable</span>' : '';
        html += `
          <div class="modal-item">
            <div><strong>${escapeHtml(item.name)}</strong> (${escapeHtml(item.english_name)})${statusNote}</div>
            <div class="modal-item-price">${escapeHtml(item.price_display)}</div>
          </div>`;
      });
      html += '</div>';
    });
    modalMenuContent.innerHTML = html;
  }

  document.getElementById('viewFullMenu')?.addEventListener('click', () => {
    buildFullMenuModal();
    menuModal?.classList.add('open');
    document.body.style.overflow = 'hidden';
  });

  document.getElementById('closeModal')?.addEventListener('click', () => {
    menuModal?.classList.remove('open');
    document.body.style.overflow = '';
  });

  menuModal?.addEventListener('click', (e) => {
    if (e.target === menuModal) {
      menuModal.classList.remove('open');
      document.body.style.overflow = '';
    }
  });

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  function generateMenuHTML() {
    const grouped = new Map();
    menuItems.forEach(item => {
      if (!grouped.has(item.category)) grouped.set(item.category, []);
      grouped.get(item.category).push(item);
    });

    let sectionsHtml = '';
    grouped.forEach((items, cat) => {
      const rows = items.map(item => `
        <tr>
          <td style="padding:7px 8px;border-bottom:1px dashed #D2C7B0;font-family:'Noto Sans Gujarati',sans-serif;font-size:12.5px;color:#1F241E;">
            <strong>${escapeHtml(item.name)}</strong>
            <span style="color:#4B5249;font-size:11px;"> (${escapeHtml(item.english_name)})</span>
            ${item.available === false ? '<span style="color:#B42318;font-size:10px;font-weight:700;"> [Unavailable]</span>' : ''}
          </td>
          <td style="padding:7px 8px;border-bottom:1px dashed #D2C7B0;text-align:right;font-size:11.5px;font-weight:700;color:#2F4228;white-space:nowrap;">
            ${escapeHtml(item.price_display)}
          </td>
        </tr>`).join('');

      sectionsHtml += `
        <div style="margin-bottom:18px;">
          <div style="background:#2F4228;color:#FAF6EE;padding:7px 12px;border-radius:6px;font-size:13px;font-weight:700;letter-spacing:0.04em;margin-bottom:6px;">
            ${escapeHtml(cat)}
          </div>
          <table width="100%" cellpadding="0" cellspacing="0" border="0">${rows}</table>
        </div>`;
    });

    return `
      <div class="pdf-page" style="width:794px;background:#FAF6EE;padding:34px 40px;box-sizing:border-box;font-family:'Plus Jakarta Sans','Noto Sans Gujarati',sans-serif;color:#1F241E;border:3px solid #2F4228;">
        <div style="text-align:center;border-bottom:2px solid #B88B2A;padding-bottom:16px;margin-bottom:20px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:0.2em;color:#B88B2A;text-transform:uppercase;">Babra, Gujarat 365421</div>
          <div style="font-size:28px;font-weight:700;color:#2F4228;margin-top:4px;">UMA KUMBHANIYA</div>
          <div style="font-family:'Noto Sans Gujarati',sans-serif;font-size:16px;font-weight:700;color:#1F241E;margin-top:4px;">ઉમા કુંભણીયા &amp; કોઠી આઈસ્ક્રીમ</div>
          <div style="font-size:11px;color:#4B5249;margin-top:8px;">
            📞 ${escapeHtml(restaurantPhone)} &nbsp;•&nbsp; 🕒 All Days: 04:00 PM – 11:45 PM &nbsp;•&nbsp; 🌱 100% Pure Vegetarian
          </div>
          <div style="font-size:10.5px;color:#2F4228;margin-top:4px;">
            Served with Red &amp; Green Chutney &nbsp;•&nbsp; Ice Cream Supplied by Shraddha Kothi Icecream
          </div>
        </div>
        ${sectionsHtml}
        <div style="text-align:center;padding-top:12px;border-top:1px solid #D2C7B0;font-size:10.5px;color:#4B5249;">
          All prices are inclusive of applicable taxes • Subject to availability • ${escapeHtml(restaurant.website_url || 'https://umakumbhaniya.netlify.app/')}
        </div>
      </div>`;
  }

  async function triggerDownloadMenuPDF(btn) {
    const originalHtml = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Generating...';
    }
    try {
      if (!window.html2canvas) {
        await loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
      }
      if (!window.jspdf) {
        await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
      }
      if (document.fonts?.ready) await document.fonts.ready;

      const wrap = document.createElement('div');
      wrap.id = 'pdf-render-wrapper';
      wrap.style.cssText = 'position:fixed;left:-99999px;top:0;width:794px;z-index:-1;pointer-events:none;';
      wrap.innerHTML = generateMenuHTML();
      document.body.appendChild(wrap);
      await new Promise(r => setTimeout(r, 350));

      const target = wrap.querySelector('.pdf-page') || wrap;
      const canvas = await html2canvas(target, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#FAF6EE',
        width: 794,
        windowWidth: 794
      });
      document.body.removeChild(wrap);

      const { jsPDF } = window.jspdf;
      const pdfW = 210;
      const pdfH = (canvas.height * pdfW) / canvas.width;
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [pdfW, pdfH] });
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, pdfW, pdfH, undefined, 'FAST');
      pdf.save('UMA-Kumbhaniya-Menu.pdf');
      showToast('Menu PDF downloaded!');
    } catch (err) {
      console.error('PDF error:', err);
      showToast('Could not generate PDF. Please try again.');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = originalHtml;
      }
    }
  }

  document.getElementById('downloadMenu')?.addEventListener('click', function () {
    triggerDownloadMenuPDF(this);
  });
  document.getElementById('modalDownloadPdfBtn')?.addEventListener('click', function () {
    triggerDownloadMenuPDF(this);
  });

  // ------------------------------------------------------------------------
  // 8. Live Verified Google Reviews Loader
  // ------------------------------------------------------------------------
  async function loadGoogleReviews() {
    const ratingEl = document.getElementById('reviewsRatingNumber');
    const heroRatingEl = document.getElementById('heroRatingValue');
    const metaEl = document.getElementById('reviewsMetaText');
    const gridEl = document.getElementById('reviewsGrid');
    if (!gridEl) return;

    try {
      const res = await fetchWithTimeout('/api/reviews', {}, 8000);
      if (!res.ok) throw new Error(`Reviews request failed (HTTP ${res.status})`);
      const data = await res.json();

      if (typeof data.rating === 'number') {
        if (ratingEl) ratingEl.textContent = data.rating.toFixed(1);
        if (heroRatingEl) {
          heroRatingEl.textContent = data.totalReviews
            ? `${data.rating.toFixed(1)} / 5 (${data.totalReviews} Google reviews)`
            : `${data.rating.toFixed(1)} / 5 on Google`;
        }
      }

      if (metaEl) {
        metaEl.textContent = data.totalReviews
          ? `Based on ${data.totalReviews} verified Google reviews`
          : (data.ratingSource || 'Google Business Profile');
      }

      if (Array.isArray(data.reviews) && data.reviews.length > 0) {
        gridEl.innerHTML = data.reviews.map(rev => {
          const stars = '★'.repeat(Math.max(1, Math.min(5, Math.round(rev.rating || 5))));
          return `
            <article class="review-card">
              <div class="review-card-header">
                <span class="review-author">${escapeHtml(rev.author)}</span>
                <span class="review-time">${escapeHtml(rev.relativeTime)}</span>
              </div>
              <div class="review-stars" aria-label="${rev.rating} out of 5 stars">${stars}</div>
              <p class="review-text">${escapeHtml(rev.text)}</p>
            </article>`;
        }).join('');
      } else {
        gridEl.innerHTML = `
          <div class="reviews-empty-notice">
            <p><strong>Verified Google Business Profile</strong></p>
            <p style="margin-top:6px;">Read genuine customer reviews or share your experience directly on our official Google Maps page.</p>
          </div>`;
      }
    } catch (err) {
      console.warn('[Reviews] Using verified profile summary fallback:', err?.message || err);
      gridEl.innerHTML = `
        <div class="reviews-empty-notice">
          <p>Read genuine customer reviews or leave feedback on our official Google Business page.</p>
        </div>`;
    }
  }

  loadGoogleReviews();

  // ------------------------------------------------------------------------
  // 9. Gallery Lightbox
  // ------------------------------------------------------------------------
  const galleryLightbox = document.getElementById('galleryLightbox');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxCaption = document.getElementById('lightboxCaption');

  document.querySelectorAll('.gallery-card').forEach(card => {
    card.addEventListener('click', () => {
      if (!galleryLightbox || !lightboxImg) return;
      lightboxImg.src = card.getAttribute('data-img') || '';
      if (lightboxCaption) lightboxCaption.textContent = card.getAttribute('data-caption') || '';
      galleryLightbox.classList.add('open');
      document.body.style.overflow = 'hidden';
    });
  });

  function closeLightbox() {
    galleryLightbox?.classList.remove('open');
    document.body.style.overflow = '';
  }

  document.getElementById('lightboxClose')?.addEventListener('click', closeLightbox);
  galleryLightbox?.addEventListener('click', (e) => {
    if (e.target === galleryLightbox) closeLightbox();
  });

  // ------------------------------------------------------------------------
  // 10. Live Driving Distance Calculator (OSRM Road Route + High-Accuracy GPS)
  // ------------------------------------------------------------------------
  const calcDistanceBtn = document.getElementById('calcDistanceBtn');
  const distanceResult = document.getElementById('distanceResult');
  const distanceValue = document.getElementById('distanceValue');

  function calculateHaversine(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  async function resolveRoadDistance(originLat, originLng) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const url = `https://router.project-osrm.org/route/v1/driving/${originLng},${originLat};${restaurantLng},${restaurantLat}?overview=false`;
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error('OSRM failed');
      const data = await res.json();
      const route = data?.routes?.[0];
      if (route && typeof route.distance === 'number') {
        return {
          km: route.distance / 1000,
          mins: Math.max(1, Math.round((route.duration || 0) / 60)),
          isRoad: true
        };
      }
    } catch (err) {
      console.warn('[Distance] OSRM road route unavailable, using Haversine fallback:', err?.message || err);
    } finally {
      clearTimeout(timer);
    }
    return {
      km: calculateHaversine(originLat, originLng, restaurantLat, restaurantLng),
      mins: null,
      isRoad: false
    };
  }

  async function reverseGeocodeName(lat, lon) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=12`, { signal: controller.signal });
      if (!res.ok) return '';
      const data = await res.json();
      const addr = data?.address || {};
      const locality = addr.suburb || addr.town || addr.village || addr.city || addr.county || '';
      const state = addr.state || '';
      return [locality, state].filter(Boolean).join(', ');
    } catch (err) {
      console.warn('[Distance] Reverse geocode skipped:', err?.message || err);
      return '';
    } finally {
      clearTimeout(timer);
    }
  }

  function getNetworkFallbackPosition() {
    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        resolve,
        reject,
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
      );
    });
  }

  function watchBestPosition() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation unsupported'));
        return;
      }
      let bestPos = null;
      let settled = false;
      let watchId = null;
      let refineTimer = null;

      const cleanup = () => {
        clearTimeout(hardTimer);
        clearTimeout(refineTimer);
        if (watchId !== null) {
          navigator.geolocation.clearWatch(watchId);
          watchId = null;
        }
      };

      const finishWithBest = async (err) => {
        if (settled) return;
        settled = true;
        cleanup();
        if (bestPos) {
          resolve(bestPos);
          return;
        }
        // If high-accuracy timed out or was unavailable (common on desktops), retry standard location once
        if (!err || err.code !== 1) {
          try {
            const fallbackPos = await getNetworkFallbackPosition();
            resolve(fallbackPos);
            return;
          } catch (fallbackErr) {
            reject(fallbackErr);
            return;
          }
        }
        reject(err);
      };

      // Allow up to 10s for first GPS/network fix before falling back
      const hardTimer = setTimeout(() => finishWithBest(null), 10000);

      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          if (!bestPos || pos.coords.accuracy < bestPos.coords.accuracy) {
            bestPos = pos;
          }
          // Accept immediately if accurate GPS/Wi-Fi fix arrives
          if (pos.coords.accuracy <= 250) {
            finishWithBest(null);
            return;
          }
          // Otherwise give GPS 2.5s after first coarse fix to refine
          if (!refineTimer) {
            refineTimer = setTimeout(() => finishWithBest(null), 2500);
          }
        },
        (err) => {
          if (err && err.code === 1) {
            // Permission denied immediately
            finishWithBest(err);
          } else if (!bestPos) {
            // POSITION_UNAVAILABLE or TIMEOUT with no fix yet -> try standard fallback
            finishWithBest(err);
          }
        },
        { enableHighAccuracy: true, timeout: 9000, maximumAge: 0 }
      );
    });
  }

  async function renderAccurateRoute(originLat, originLng, opts = {}) {
    if (!distanceResult || !distanceValue) return;
    distanceResult.style.display = 'block';
    distanceValue.innerHTML = '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Calculating road distance...';

    const [route, resolvedLabel] = await Promise.all([
      resolveRoadDistance(originLat, originLng),
      opts.originLabel ? Promise.resolve(opts.originLabel) : reverseGeocodeName(originLat, originLng)
    ]);

    const formattedDist = route.km < 1 ? `${Math.round(route.km * 1000)} m` : `${route.km.toFixed(1)} km`;
    const timeText = route.mins ? ` (~${route.mins} min drive)` : '';
    const routeType = route.isRoad ? 'by road' : 'straight-line';
    const dirUrl = `https://www.google.com/maps/dir/?api=1&origin=${originLat},${originLng}&destination=${restaurantLat},${restaurantLng}`;
    const placeStr = resolvedLabel ? escapeHtml(resolvedLabel) : `${originLat.toFixed(4)}, ${originLng.toFixed(4)}`;
    const accText = typeof opts.accuracy === 'number'
      ? ` (±${opts.accuracy >= 1000 ? (opts.accuracy / 1000).toFixed(1) + ' km' : Math.round(opts.accuracy) + ' m'})`
      : '';
    const sourcePrefix = opts.fromMapPin ? 'Pinned location' : 'From GPS';

    distanceValue.innerHTML = `
      ${formattedDist} ${routeType}${timeText} • <a href="${dirUrl}" target="_blank" rel="noopener noreferrer" class="text-link">Start Directions</a>
      <span class="distance-accuracy-note">${sourcePrefix}: ${placeStr}${accText}</span>
      <div class="distance-fallback-actions">
        <button type="button" class="btn btn-outline btn-sm" id="reopenMapPickerBtn"><i class="fas fa-map-pin" aria-hidden="true"></i> Adjust Pin on Map</button>
      </div>
    `;
  }

  async function handleBrowserLocation(pos) {
    if (!distanceResult || !distanceValue) return;
    distanceResult.style.display = 'block';
    const { latitude, longitude, accuracy } = pos.coords;

    // Desktop / broadband IP geolocation reports coarse ISP nodes (e.g. ±50 km).
    // Never show bogus IP-calculated km; instead offer 1-click Babra Map Pin Picker or Google Maps.
    if (typeof accuracy === 'number' && accuracy > 2000) {
      const resolvedLabel = await reverseGeocodeName(latitude, longitude);
      const placeStr = resolvedLabel ? escapeHtml(resolvedLabel) : 'approximate IP city';
      const accKm = (accuracy / 1000).toFixed(1);
      const mapsLiveUrl = `https://www.google.com/maps/dir/?api=1&destination=${restaurantLat},${restaurantLng}`;
      distanceValue.innerHTML = `
        Device GPS unavailable (browser IP estimate: ${placeStr}, ±${accKm} km)
        <span class="distance-accuracy-note">Pin your street/area on our Babra map to measure exact road distance, or open Google Maps:</span>
        <div class="distance-fallback-actions">
          <button type="button" class="btn btn-primary btn-sm" id="openMapPickerBtn"><i class="fas fa-map-pin" aria-hidden="true"></i> Pin My Location on Map</button>
          <a href="${mapsLiveUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm"><i class="fas fa-diamond-turn-right" aria-hidden="true"></i> Google Maps Live Route</a>
        </div>
      `;
      return;
    }

    await renderAccurateRoute(latitude, longitude, { accuracy });
  }

  calcDistanceBtn?.addEventListener('click', async () => {
    if (!navigator.geolocation) {
      if (distanceResult && distanceValue) {
        distanceResult.style.display = 'block';
        distanceValue.innerHTML = `
          Geolocation unavailable in this browser.
          <div class="distance-fallback-actions">
            <button type="button" class="btn btn-primary btn-sm" id="openMapPickerBtn"><i class="fas fa-map-pin" aria-hidden="true"></i> Pin My Location on Map</button>
          </div>
        `;
      }
      return;
    }

    const originalHtml = '<i class="fas fa-location-crosshairs" aria-hidden="true"></i> Find Distance';
    calcDistanceBtn.disabled = true;
    calcDistanceBtn.innerHTML = '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Locating...';

    try {
      const pos = await watchBestPosition();
      await handleBrowserLocation(pos);
      calcDistanceBtn.innerHTML = '<i class="fas fa-check" aria-hidden="true"></i> Located';
    } catch (err) {
      calcDistanceBtn.innerHTML = originalHtml;
      if (distanceResult && distanceValue) {
        distanceResult.style.display = 'block';
        const mapsLiveUrl = `https://www.google.com/maps/dir/?api=1&destination=${restaurantLat},${restaurantLng}`;
        let reason = 'Could not get GPS signal on this device.';
        if (!window.isSecureContext) {
          reason = 'Browser location requires HTTPS on network URLs.';
        } else if (err && err.code === 1) {
          reason = 'Location permission was blocked in browser site settings.';
        } else if (err && err.code === 2) {
          reason = 'Location service is unavailable on this browser/device.';
        } else if (err && err.code === 3) {
          reason = 'Location request timed out before GPS responded.';
        }
        distanceValue.innerHTML = `
          ${reason}
          <span class="distance-accuracy-note">Pin your location on the Babra map to measure exact road distance, or open Google Maps:</span>
          <div class="distance-fallback-actions">
            <button type="button" class="btn btn-primary btn-sm" id="openMapPickerBtn"><i class="fas fa-map-pin" aria-hidden="true"></i> Pin My Location on Map</button>
            <a href="${mapsLiveUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm"><i class="fas fa-diamond-turn-right" aria-hidden="true"></i> Google Maps Live Route</a>
          </div>
        `;
      }
    } finally {
      calcDistanceBtn.disabled = false;
    }
  });

  // Lazy-loaded Interactive Leaflet Map Pin Picker
  const mapPickerModal = document.getElementById('mapPickerModal');
  const mapPickerCanvas = document.getElementById('mapPickerCanvas');
  const mapPickerStatus = document.getElementById('mapPickerStatus');
  const confirmMapPinBtn = document.getElementById('confirmMapPinBtn');
  const mapPickerSearchInput = document.getElementById('mapPickerSearchInput');
  const mapPickerSearchBtn = document.getElementById('mapPickerSearchBtn');

  let leafletMap = null;
  let userPinMarker = null;
  let selectedPinData = null;

  function loadStylesheet(href) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`link[href="${href}"]`)) {
        resolve();
        return;
      }
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.onload = resolve;
      link.onerror = reject;
      document.head.appendChild(link);
    });
  }

  async function ensureLeafletLoaded() {
    if (!window.L) {
      await loadStylesheet('https://unpkg.com/leaflet@1.9.4/dist/leaflet.css');
      await loadScript('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js');
    }
  }

  async function selectMapPin(lat, lng, customLabel = '') {
    if (!leafletMap || !window.L) return;
    if (userPinMarker) {
      userPinMarker.setLatLng([lat, lng]);
    } else {
      userPinMarker = window.L.marker([lat, lng]).addTo(leafletMap);
    }
    userPinMarker.bindPopup('Your Selected Location').openPopup();

    if (mapPickerStatus) {
      mapPickerStatus.innerHTML = '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Calculating exact road distance...';
    }
    if (confirmMapPinBtn) confirmMapPinBtn.style.display = 'none';

    const [route, revName] = await Promise.all([
      resolveRoadDistance(lat, lng),
      customLabel ? Promise.resolve(customLabel) : reverseGeocodeName(lat, lng)
    ]);

    const formattedDist = route.km < 1 ? `${Math.round(route.km * 1000)} m` : `${route.km.toFixed(1)} km`;
    const timeText = route.mins ? ` (~${route.mins} min drive)` : '';
    const routeType = route.isRoad ? 'by road' : 'straight-line';
    const label = revName || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;

    selectedPinData = { lat, lng, label };
    if (mapPickerStatus) {
      mapPickerStatus.innerHTML = `<strong>${formattedDist} ${routeType}</strong>${timeText} from <em>${escapeHtml(label)}</em>`;
    }
    if (confirmMapPinBtn) {
      confirmMapPinBtn.style.display = 'inline-flex';
    }
  }

  async function openMapPicker() {
    if (!mapPickerModal || !mapPickerCanvas) return;
    mapPickerModal.classList.add('open');
    document.body.style.overflow = 'hidden';

    if (mapPickerStatus && !selectedPinData) {
      mapPickerStatus.innerHTML = '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Loading Babra map...';
    }

    try {
      await ensureLeafletLoaded();
      if (!leafletMap) {
        leafletMap = window.L.map('mapPickerCanvas').setView([restaurantLat, restaurantLng], 15);
        window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap contributors'
        }).addTo(leafletMap);

        const shopCircle = window.L.circleMarker([restaurantLat, restaurantLng], {
          radius: 9,
          color: '#162611',
          fillColor: '#A67818',
          fillOpacity: 0.95,
          weight: 2.5
        }).addTo(leafletMap);
        shopCircle.bindPopup('<strong>UMA Kumbhaniya</strong><br/>SH31, Babra, Gujarat').openPopup();

        leafletMap.on('click', (e) => {
          selectMapPin(e.latlng.lat, e.latlng.lng);
        });

        if (mapPickerStatus) {
          mapPickerStatus.innerHTML = 'Click or tap anywhere on the map to drop your pin and measure exact road distance to <strong>UMA Kumbhaniya</strong>.';
        }
      }
      setTimeout(() => leafletMap?.invalidateSize(), 120);
    } catch (err) {
      console.warn('[Distance] Map picker failed to load:', err?.message || err);
      if (mapPickerStatus) {
        mapPickerStatus.textContent = 'Could not load map tiles. Please use Get Directions in Google Maps.';
      }
    }
  }

  async function searchMapArea() {
    const q = (mapPickerSearchInput?.value || '').trim();
    if (q.length < 2) return;
    if (mapPickerSearchBtn) {
      mapPickerSearchBtn.disabled = true;
      mapPickerSearchBtn.textContent = '...';
    }
    try {
      const fullQ = /gujarat|india/i.test(q) ? q : `${q}, Gujarat, India`;
      // Viewbox prioritizes Saurashtra / Babra / Amreli / Rajkot area first
      const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&viewbox=70.5,22.5,72.1,21.1&bounded=0&limit=5&addressdetails=1&q=${encodeURIComponent(fullQ)}`;
      const res = await fetchWithTimeout(url, {}, 7000);
      if (!res.ok) throw new Error(`Map search HTTP ${res.status}`);
      const places = await res.json();
      if (!Array.isArray(places) || places.length === 0) {
        showToast('Area not found. Click directly on the map instead.');
        return;
      }
      const preferred = new Set(['city', 'town', 'village', 'hamlet', 'suburb', 'neighbourhood', 'road', 'bus_stop', 'amenity']);
      const place = places.find(p => preferred.has(p.type) || preferred.has(p.addresstype)) || places[0];
      const lat = parseFloat(place.lat);
      const lng = parseFloat(place.lon);
      if (!isNaN(lat) && !isNaN(lng) && leafletMap) {
        leafletMap.setView([lat, lng], 15);
        await selectMapPin(lat, lng, place.display_name.split(',').slice(0, 2).join(', '));
      }
    } catch (err) {
      console.warn('[Distance] Map area search failed:', err?.message || err);
      showToast('Search failed. Tap directly on the map to drop your pin.');
    } finally {
      if (mapPickerSearchBtn) {
        mapPickerSearchBtn.disabled = false;
        mapPickerSearchBtn.textContent = 'Find';
      }
    }
  }

  distanceValue?.addEventListener('click', (e) => {
    if (e.target.closest('#openMapPickerBtn') || e.target.closest('#reopenMapPickerBtn')) {
      openMapPicker();
    }
  });

  confirmMapPinBtn?.addEventListener('click', async () => {
    if (!selectedPinData) return;
    mapPickerModal?.classList.remove('open');
    document.body.style.overflow = '';
    await renderAccurateRoute(selectedPinData.lat, selectedPinData.lng, {
      originLabel: selectedPinData.label,
      fromMapPin: true
    });
  });

  mapPickerSearchBtn?.addEventListener('click', searchMapArea);
  mapPickerSearchInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      searchMapArea();
    }
  });

  document.getElementById('closeMapPickerModal')?.addEventListener('click', () => {
    mapPickerModal?.classList.remove('open');
    document.body.style.overflow = '';
  });
  mapPickerModal?.addEventListener('click', (e) => {
    if (e.target === mapPickerModal) {
      mapPickerModal.classList.remove('open');
      document.body.style.overflow = '';
    }
  });



  // ------------------------------------------------------------------------
  // 11. Contact Form (EmailJS Preserved)
  // ------------------------------------------------------------------------
  const EMAILJS_SERVICE_ID = 'service_ln8kean';
  const EMAILJS_TEMPLATE_ID = 'template_kxdzbj4';
  const contactForm = document.getElementById('contactForm');
  const sendMsgBtn = document.getElementById('sendMsgBtn');
  const formSuccess = document.getElementById('formSuccess');

  function setFieldError(id, msg) {
    const el = document.getElementById(id);
    const err = document.getElementById(`${id}Error`);
    el?.classList.add('error');
    if (err) err.textContent = msg;
  }

  function clearFieldError(id) {
    const el = document.getElementById(id);
    const err = document.getElementById(`${id}Error`);
    el?.classList.remove('error');
    if (err) err.textContent = '';
  }

  ['name', 'phone', 'message'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', () => clearFieldError(id));
  });

  let lastContactSubmitAt = 0;

  contactForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    ['name', 'phone', 'message'].forEach(clearFieldError);
    formSuccess?.classList.remove('show');

    const hpVal = (document.getElementById('contactHp')?.value || '').trim();
    if (hpVal.length > 0) {
      return;
    }

    const now = Date.now();
    if (now - lastContactSubmitAt < 20000) {
      showToast('Please wait a few seconds before sending another message.');
      return;
    }

    const nameEl = document.getElementById('name');
    const phoneEl = document.getElementById('phone');
    const messageEl = document.getElementById('message');

    const nameVal = (nameEl?.value || '').trim();
    const phoneVal = (phoneEl?.value || '').trim().replace(/[\s-]/g, '');
    const msgVal = (messageEl?.value || '').trim();

    let valid = true;
    if (nameVal.length < 2 || nameVal.length > 80) {
      setFieldError('name', 'Please enter your full name (2–80 characters).');
      valid = false;
    }
    if (!/^(?:\+91|91)?[6789]\d{9}$/.test(phoneVal)) {
      setFieldError('phone', 'Please enter a valid 10-digit Indian mobile number.');
      valid = false;
    }
    if (msgVal.length < 10 || msgVal.length > 1500) {
      setFieldError('message', 'Please write a message (10–1500 characters).');
      valid = false;
    }
    if (!valid) return;

    const originalHtml = sendMsgBtn ? sendMsgBtn.innerHTML : '';
    if (sendMsgBtn) {
      sendMsgBtn.disabled = true;
      sendMsgBtn.innerHTML = '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Sending...';
    }

    try {
      if (!window.emailjs) throw new Error('Email service unavailable');
      const sendTask = emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
        from_name: nameVal,
        from_phone: phoneEl.value.trim(),
        message: msgVal,
        to_name: 'UMA Kumbhaniya'
      });
      const timeoutTask = new Promise((_, reject) => setTimeout(() => reject(new Error('Request timed out')), 12000));
      await Promise.race([sendTask, timeoutTask]);
      lastContactSubmitAt = Date.now();
      formSuccess?.classList.add('show');
      contactForm.reset();
    } catch (err) {
      console.warn('[Contact] EmailJS delivery failed:', err?.message || err);
      showToast('Could not send message right now. Please call or WhatsApp +91 90991 28700.');
    } finally {
      if (sendMsgBtn) {
        sendMsgBtn.disabled = false;
        sendMsgBtn.innerHTML = originalHtml;
      }
    }
  });

  // ------------------------------------------------------------------------
  // 12. Share Website Modal
  // ------------------------------------------------------------------------
  const shareModal = document.getElementById('shareModal');
  const shareUrlInput = document.getElementById('shareUrlInput');
  const shareWhatsapp = document.getElementById('shareWhatsapp');
  const shareFacebook = document.getElementById('shareFacebook');
  const shareTwitter = document.getElementById('shareTwitter');

  function openShareModal() {
    const siteUrl = window.location.href;
    const shareText = encodeURIComponent('Check out UMA Kumbhaniya in Babra for fresh Gujarati Kumbhaniya, Bhajiya, and Kothi Ice Cream!');
    if (navigator.share) {
      navigator.share({
        title: 'UMA Kumbhaniya — Babra',
        text: 'Fresh Gujarati Kumbhaniya, Bhajiya & Kothi Ice Cream in Babra!',
        url: siteUrl
      }).catch(() => {});
      return;
    }
    if (shareUrlInput) shareUrlInput.value = siteUrl;
    if (shareWhatsapp) shareWhatsapp.href = `https://api.whatsapp.com/send?text=${shareText}%20${encodeURIComponent(siteUrl)}`;
    if (shareFacebook) shareFacebook.href = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(siteUrl)}`;
    if (shareTwitter) shareTwitter.href = `https://twitter.com/intent/tweet?url=${encodeURIComponent(siteUrl)}&text=${shareText}`;
    shareModal?.classList.add('open');
  }

  function copyWebsiteLink() {
    navigator.clipboard?.writeText(window.location.href).then(() => {
      showToast(currentLang === 'gu' ? 'વેબસાઇટ લિંક કોપી થઈ!' : 'Website link copied!');
    });
  }

  document.querySelectorAll('#navShareBtn, #drawerShareBtn').forEach(btn => {
    btn.addEventListener('click', openShareModal);
  });
  document.getElementById('shareModalClose')?.addEventListener('click', () => shareModal?.classList.remove('open'));
  shareModal?.addEventListener('click', (e) => {
    if (e.target === shareModal) shareModal.classList.remove('open');
  });
  document.getElementById('shareCopyLink')?.addEventListener('click', copyWebsiteLink);
  document.getElementById('shareCopyInputBtn')?.addEventListener('click', copyWebsiteLink);

  // ------------------------------------------------------------------------
  // 13. TasteAI Concierge & Server-Side VIP Auth (No Frontend Secrets)
  // ------------------------------------------------------------------------
  const conciergeDrawer = document.getElementById('conciergeDrawer');
  const conciergeChatBody = document.getElementById('conciergeChatBody');
  const conciergeInput = document.getElementById('conciergeInput');
  const conciergeTyping = document.getElementById('conciergeTypingIndicator');
  const conciergeUnlockPanel = document.getElementById('conciergeUnlockPanel');
  const unlockPasscodeInput = document.getElementById('unlockPasscodeInput');
  const unlockErrorMsg = document.getElementById('unlockErrorMsg');
  const conciergeModeToggle = document.getElementById('conciergeModeToggle');
  const conciergeModeText = document.getElementById('conciergeModeText');
  const conciergeModeIcon = document.getElementById('conciergeModeIcon');

  const MAX_SMART_MSGS = 5;
  const WINDOW_MS = 8 * 60 * 60 * 1000;
  const chatHistory = [];
  let currentMode = sessionStorage.getItem('uma_ai_mode') || 'smart';

  function getVipToken() {
    return localStorage.getItem('uma_vip_token') || '';
  }

  function isVipActive() {
    return Boolean(getVipToken());
  }

  function getSmartTimestamps() {
    try {
      const list = JSON.parse(localStorage.getItem('uma_smart_timestamps_v4') || '[]');
      const now = Date.now();
      const valid = Array.isArray(list) ? list.filter(ts => (now - ts) < WINDOW_MS) : [];
      localStorage.setItem('uma_smart_timestamps_v4', JSON.stringify(valid));
      return valid;
    } catch (err) {
      console.warn('[TasteAI] Unable to read local rate history:', err?.message || err);
      return [];
    }
  }

  function recordSmartCall() {
    const valid = getSmartTimestamps();
    valid.push(Date.now());
    localStorage.setItem('uma_smart_timestamps_v4', JSON.stringify(valid));
  }

  function updateModeUI() {
    if (!conciergeModeToggle || !conciergeModeText) return;
    if (isVipActive()) {
      currentMode = 'smart';
      conciergeModeToggle.className = 'concierge-mode-toggle mode-vip';
      conciergeModeText.textContent = 'VIP';
      if (conciergeModeIcon) conciergeModeIcon.className = 'fas fa-crown';
      return;
    }

    const used = getSmartTimestamps().length;
    if (used >= MAX_SMART_MSGS) {
      currentMode = 'local';
      conciergeModeToggle.className = 'concierge-mode-toggle';
      conciergeModeText.textContent = 'Fast Mode';
      if (conciergeModeIcon) conciergeModeIcon.className = 'fas fa-bolt';
      return;
    }

    if (currentMode === 'smart') {
      conciergeModeToggle.className = 'concierge-mode-toggle';
      conciergeModeText.textContent = `Smart (${MAX_SMART_MSGS - used} left)`;
      if (conciergeModeIcon) conciergeModeIcon.className = 'fas fa-sparkles';
    } else {
      conciergeModeToggle.className = 'concierge-mode-toggle';
      conciergeModeText.textContent = 'Fast Mode';
      if (conciergeModeIcon) conciergeModeIcon.className = 'fas fa-bolt';
    }
  }

  // Validate existing stored VIP token on startup
  if (isVipActive()) {
    fetchWithTimeout('/api/ai/auth', {
      headers: { Authorization: `Bearer ${getVipToken()}` }
    }, 6000)
      .then(r => (r.ok ? r.json() : null))
      .then(status => {
        if (status && !status.authenticated) {
          localStorage.removeItem('uma_vip_token');
          updateModeUI();
        }
      })
      .catch((err) => {
        console.warn('[TasteAI] Startup VIP check skipped:', err?.message || err);
      });
  }

  updateModeUI();

  conciergeModeToggle?.addEventListener('click', () => {
    if (isVipActive()) return;
    if (getSmartTimestamps().length >= MAX_SMART_MSGS) return;
    currentMode = currentMode === 'smart' ? 'local' : 'smart';
    sessionStorage.setItem('uma_ai_mode', currentMode);
    updateModeUI();
  });

  function toggleConcierge(openState) {
    if (!conciergeDrawer) return;
    const shouldOpen = typeof openState === 'boolean' ? openState : !conciergeDrawer.classList.contains('open');
    conciergeDrawer.classList.toggle('open', shouldOpen);
    if (shouldOpen) {
      setTimeout(() => conciergeInput?.focus(), 120);
    } else {
      conciergeDrawer.classList.remove('fullscreen');
    }
  }

  document.getElementById('conciergeToggleBtn')?.addEventListener('click', () => toggleConcierge());
  document.getElementById('heroConciergeBtn')?.addEventListener('click', () => toggleConcierge(true));
  document.getElementById('stickyConciergeBtn')?.addEventListener('click', () => toggleConcierge(true));
  document.getElementById('conciergeCloseBtn')?.addEventListener('click', () => toggleConcierge(false));

  document.getElementById('conciergeFullscreenBtn')?.addEventListener('click', () => {
    const isFull = conciergeDrawer?.classList.toggle('fullscreen');
    const icon = document.getElementById('conciergeFullscreenIcon');
    if (icon) icon.className = isFull ? 'fas fa-compress' : 'fas fa-expand';
  });

  document.getElementById('conciergeUnlockBtn')?.addEventListener('click', () => {
    if (!conciergeUnlockPanel) return;
    const show = conciergeUnlockPanel.style.display === 'none';
    conciergeUnlockPanel.style.display = show ? 'block' : 'none';
    if (show) {
      if (unlockErrorMsg) unlockErrorMsg.style.display = 'none';
      unlockPasscodeInput?.focus();
    }
  });

  document.getElementById('unlockPanelCloseBtn')?.addEventListener('click', () => {
    if (conciergeUnlockPanel) conciergeUnlockPanel.style.display = 'none';
  });

  document.getElementById('unlockPasscodeForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const passcode = (unlockPasscodeInput?.value || '').trim();
    if (!passcode) return;

    try {
      const res = await fetchWithTimeout('/api/ai/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode })
      }, 8000);
      const data = await res.json();
      if (res.ok && data.token) {
        localStorage.setItem('uma_vip_token', data.token);
        if (conciergeUnlockPanel) conciergeUnlockPanel.style.display = 'none';
        if (unlockPasscodeInput) unlockPasscodeInput.value = '';
        updateModeUI();
        appendChatMessage('VIP access verified on server. Unlimited Smart AI is active on this device.', false, 'restaurant_info');
      } else {
        if (unlockErrorMsg) {
          unlockErrorMsg.textContent = data.error || 'Verification failed.';
          unlockErrorMsg.style.display = 'block';
        }
      }
    } catch (err) {
      console.warn('[TasteAI] VIP unlock request failed:', err?.message || err);
      if (unlockErrorMsg) {
        unlockErrorMsg.textContent = 'Unable to reach verification server. Please check your connection and try again.';
        unlockErrorMsg.style.display = 'block';
      }
    }
  });

  function formatSafeMarkdown(text) {
    const escaped = escapeHtml(text || '');
    return escaped
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" style="color:var(--olive-primary);text-decoration:underline;">$1</a>')
      .replace(/\n/g, '<br>');
  }

  function appendChatMessage(text, isUser = false, sourceType = null) {
    if (!conciergeChatBody) return;
    const bubble = document.createElement('div');
    bubble.className = `chat-bubble ${isUser ? 'user-bubble' : 'bot-bubble'}`;
    let html = `<p>${formatSafeMarkdown(text)}</p>`;
    if (!isUser && sourceType) {
      const labels = {
        menu: 'Verified Menu Data',
        restaurant_info: 'Official Shop Info',
        faq: 'Verified FAQ',
        website: 'Website Info'
      };
      html += `<div class="chat-source-badge"><i class="fas fa-check-circle" aria-hidden="true"></i> ${labels[sourceType] || 'Verified Info'}</div>`;
    }
    bubble.innerHTML = html;
    conciergeChatBody.appendChild(bubble);
    conciergeChatBody.scrollTop = conciergeChatBody.scrollHeight;
  }

  function localClientFallback(query) {
    const q = (query || '').toLowerCase().trim();
    const matches = menuItems.filter(item => matchesMenuQuery(item, q));
    if (matches.length > 0) {
      const list = matches.slice(0, 6).map(i => {
        const avail = i.available === false ? ' *(Currently Unavailable)*' : '';
        return `• **${i.name}** (${i.english_name}): ${i.price_display}${avail}`;
      }).join('\n');
      return { answer: `Here is what I found in our official menu:\n\n${list}`, sourceType: 'menu' };
    }
    if (q.includes('hour') || q.includes('open') || q.includes('time')) {
      return { answer: `We are open **${restaurant.opening_hours?.display_text || 'All Days: 04:00 PM – 11:45 PM'} IST** in Babra, Gujarat.`, sourceType: 'restaurant_info' };
    }
    if (q.includes('phone') || q.includes('call') || q.includes('contact') || q.includes('whatsapp')) {
      return { answer: `Call or WhatsApp us at **${restaurantPhone}**.`, sourceType: 'restaurant_info' };
    }
    return {
      answer: `I couldn't reach the server right now. You can browse the menu on this page or call/WhatsApp **${restaurantPhone}**.`,
      sourceType: 'restaurant_info'
    };
  }

  async function handleConciergeQuery(query) {
    const q = query.trim();
    if (!q) return;
    appendChatMessage(q, true);
    chatHistory.push({ role: 'user', content: q });
    if (conciergeTyping) conciergeTyping.style.display = 'flex';

    const vipToken = getVipToken();
    const useSmart = Boolean(vipToken) || (currentMode === 'smart' && getSmartTimestamps().length < MAX_SMART_MSGS);
    if (useSmart && !vipToken) {
      recordSmartCall();
      updateModeUI();
    }

    try {
      const headers = { 'Content-Type': 'application/json' };
      if (vipToken) headers.Authorization = `Bearer ${vipToken}`;

      const res = await fetchWithTimeout('/api/ai/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: q,
          history: chatHistory.slice(-6),
          mode: useSmart ? 'smart' : 'local'
        })
      }, 12000);

      if (res.ok) {
        const data = await res.json();
        if (conciergeTyping) conciergeTyping.style.display = 'none';
        const answer = data.answer || "I couldn't find that information on the website.";
        appendChatMessage(answer, false, data.sourceType);
        chatHistory.push({ role: 'bot', content: answer });
        return;
      }
    } catch (err) {
      console.warn('[TasteAI] Falling back to offline client engine:', err?.message || err);
    }

    if (conciergeTyping) conciergeTyping.style.display = 'none';
    const fb = localClientFallback(q);
    appendChatMessage(fb.answer, false, fb.sourceType);
    chatHistory.push({ role: 'bot', content: fb.answer });
  }

  document.getElementById('conciergeForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (conciergeInput && conciergeInput.value.trim()) {
      const val = conciergeInput.value.trim();
      conciergeInput.value = '';
      handleConciergeQuery(val);
    }
  });

  conciergeChatBody?.addEventListener('click', (e) => {
    const chip = e.target.closest('.prompt-chip');
    if (chip) {
      const q = chip.getAttribute('data-query');
      if (q) handleConciergeQuery(q);
    }
  });

  document.getElementById('conciergeClearBtn')?.addEventListener('click', () => {
    chatHistory.length = 0;
    if (conciergeChatBody) {
      conciergeChatBody.innerHTML = `
        <div class="chat-bubble bot-bubble">
          <p>🙏 Welcome to <strong>UMA Kumbhaniya</strong>! Ask me about our Gujarati Kumbhaniya &amp; Bhajiya, Red &amp; Green chutney, Shraddha Kothi Icecream flavors &amp; pack prices, drinks, or opening hours.</p>
        </div>
        <div class="concierge-quick-prompts" id="conciergeQuickPrompts">
          <button type="button" class="prompt-chip" data-query="What bhajiya do you serve?">🌶 Kumbhaniya &amp; Bhajiya</button>
          <button type="button" class="prompt-chip" data-query="What ice cream flavors and sizes are available?">🍦 Kothi Ice Cream</button>
          <button type="button" class="prompt-chip" data-query="What items are ₹50 or under?">💰 Items ₹50 or under</button>
          <button type="button" class="prompt-chip" data-query="What are your opening hours?">🕐 Opening hours</button>
          <button type="button" class="prompt-chip" data-query="Where is the shop located?">📍 Location</button>
        </div>`;
    }
  });

  // Global Escape key closes open modals/drawers
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    setDrawerOpen(false);
    setCartOpen(false);
    dishDetailModal?.classList.remove('open');
    menuModal?.classList.remove('open');
    shareModal?.classList.remove('open');
    closeLightbox();
    toggleConcierge(false);
  });
});
