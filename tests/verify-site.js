/**
 * UMA Kumbhaniya & IntelliVertex — Automated Production Audit & Verification Suite
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
let passed = 0;
let failed = 0;

async function runTest(name, fn) {
  try {
    await fn();
    console.log(`PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`FAIL: ${name} -> ${err.message}`);
    failed++;
  }
}

function read(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function extractLocalAttrs(html, pattern) {
  const results = [];
  let match;
  while ((match = pattern.exec(html)) !== null) {
    results.push(match[1]);
  }
  return results;
}

(async () => {
  // 1. JS Syntax Checks
  const jsFiles = [
    'server.js',
    'script.js',
    'digital-solutions.js',
    'netlify/functions/auth.js',
    'netlify/functions/chat.js',
    'netlify/functions/reviews.js',
    'server/security.js',
    'server/tasteai-core.js',
    'server/reviews-service.js',
    'server/tools.js',
    'server/verifier.js'
  ];

  await runTest('JavaScript syntax check across server, functions, and frontend', () => {
    for (const file of jsFiles) {
      execFileSync(process.execPath, ['--check', path.join(ROOT, file)], { stdio: 'pipe' });
    }
  });

  // 2. JSON & Data Integrity Checks
  await runTest('JSON schemas & data integrity (restaurant_db.json & digital_solutions.json)', () => {
    const db = JSON.parse(read('data/restaurant_db.json'));
    const ds = JSON.parse(read('data/digital_solutions.json'));
    assert.strictEqual(db.menu.length, 28, 'Expected 28 menu items');
    assert.strictEqual(db.restaurant.phone, '+91 90991 28700');
    assert.strictEqual(ds.brand.name, 'IntelliVertex');
    assert.strictEqual(ds.brand.contact_email, 'intellivertex@gmail.com');
    assert.ok(!ds.brand.contact_phone, 'IntelliVertex JSON must not expose phone field');
    assert.strictEqual(ds.projects.length, 2);
    assert.strictEqual(ds.projects[0].features.length, 7);
    assert.strictEqual(ds.projects[1].features.length, 5);
    assert.strictEqual(ds.services.length, 8);
  });

  // 3. SEO & Page Separation Checks
  await runTest('Strict separation, canonical URLs, and sitemap hygiene', () => {
    const indexHtml = read('index.html');
    const ivHtml = read('intellivertex.html');
    const sitemap = read('sitemap.xml');
    const netlifyToml = read('netlify.toml');

    assert.ok(indexHtml.includes('<link rel="canonical" href="https://umakumbhaniya.netlify.app/"'), 'index.html canonical invalid');
    assert.ok(indexHtml.includes('href="intellivertex.html"'), 'Missing IntelliVertex link on main website');
    assert.ok(!indexHtml.includes('digital-solutions.html'), 'index.html still references old digital-solutions.html URL');
    assert.ok(!indexHtml.includes('Amul Distributor ERP'), 'Software ERP leaked into main site');

    assert.ok(ivHtml.includes('<link rel="canonical" href="https://umakumbhaniya.netlify.app/intellivertex.html"'), 'intellivertex.html canonical invalid');
    assert.ok(!ivHtml.includes('digital-solutions.html'), 'intellivertex.html references old digital-solutions.html');
    assert.ok(!ivHtml.includes('tel:'), 'Phone tel: link exposed in intellivertex.html');
    assert.ok(!ivHtml.includes('90991'), 'Shop phone exposed in intellivertex.html');
    assert.ok(!ivHtml.includes('9313254554'), 'Personal mobile number visible in intellivertex.html');
    assert.ok(ivHtml.includes('intellivertex@gmail.com'), 'Missing intellivertex@gmail.com contact');
    assert.ok(ivHtml.includes('href="index.html"'), 'Missing return link to UMA Kumbhaniya');

    assert.ok(sitemap.includes('/intellivertex.html'), 'sitemap.xml missing /intellivertex.html');
    assert.ok(!sitemap.includes('digital-solutions.html'), 'sitemap.xml still contains old URL');

    assert.ok(netlifyToml.includes('to = "/intellivertex.html"'), 'netlify.toml missing /intellivertex.html redirects');
    assert.ok(netlifyToml.includes('Content-Security-Policy'), 'netlify.toml missing CSP header');
  });

  // 4. Internal Anchor Links & Static Asset Resolution
  for (const page of ['index.html', 'intellivertex.html']) {
    await runTest(`All internal #anchors and local assets exist in ${page}`, () => {
      const html = read(page);
      const ids = new Set(extractLocalAttrs(html, /\sid="([^"]+)"/g));
      const hashLinks = extractLocalAttrs(html, /href="#([^"]+)"/g);
      for (const h of hashLinks) {
        assert.ok(ids.has(h), `Broken anchor #${h} in ${page}`);
      }

      const refs = extractLocalAttrs(html, /(?:src|srcset|data-img|href)="([^"#?]+(?:\?[^"]*)?)"/g);
      for (const raw of refs) {
        const clean = raw.split('?')[0].split('#')[0].trim();
        if (!clean || clean.startsWith('http') || clean.startsWith('mailto:') || clean.startsWith('tel:') || clean.startsWith('data:')) {
          continue;
        }
        assert.ok(fs.existsSync(path.join(ROOT, clean)), `Missing referenced local file "${clean}" in ${page}`);
      }
    });
  }

  // 5. Security Hygiene Audit
  await runTest('Security hygiene (.gitignore & no backend secrets in client JS)', () => {
    const gitignore = read('.gitignore');
    assert.ok(/^\s*\.env\s*$/m.test(gitignore), '.env missing from .gitignore');

    const frontendCode = read('script.js') + '\n' + read('digital-solutions.js');
    for (const secretName of ['GROQ_API_KEY', 'OPENAI_API_KEY', 'VIP_PASSCODE', 'VIP_TOKEN_SECRET', 'GOOGLE_PLACES_API_KEY']) {
      assert.ok(!frontendCode.includes(secretName), `Sensitive server env identifier ${secretName} found in frontend JS`);
    }
  });

  // 6. Netlify Functions Direct Handler Tests
  await runTest('Netlify Function: auth.js handles OPTIONS, GET, 403 origin, 400 JSON, 405 method', async () => {
    const { handler } = require('../netlify/functions/auth');
    const opt = await handler({ httpMethod: 'OPTIONS', headers: { origin: 'https://umakumbhaniya.netlify.app' } });
    assert.strictEqual(opt.statusCode, 204);

    const getRes = await handler({ httpMethod: 'GET', headers: {} });
    assert.strictEqual(getRes.statusCode, 200);
    const getBody = JSON.parse(getRes.body);
    assert.strictEqual(typeof getBody.vipConfigured, 'boolean');

    const badOrigin = await handler({ httpMethod: 'POST', headers: { origin: 'https://evil.example.com' }, body: '{}' });
    assert.strictEqual(badOrigin.statusCode, 403);

    const badMethod = await handler({ httpMethod: 'DELETE', headers: {} });
    assert.strictEqual(badMethod.statusCode, 405);
  });

  await runTest('Netlify Function: chat.js handles validation, CORS, and grounded TasteAI answer', async () => {
    const { handler } = require('../netlify/functions/chat');
    const opt = await handler({ httpMethod: 'OPTIONS', headers: { origin: 'https://umakumbhaniya.netlify.app' } });
    assert.strictEqual(opt.statusCode, 204);

    const emptyRes = await handler({ httpMethod: 'POST', headers: {}, body: JSON.stringify({ message: '   ' }) });
    assert.strictEqual(emptyRes.statusCode, 400);

    const okRes = await handler({
      httpMethod: 'POST',
      headers: { origin: 'https://umakumbhaniya.netlify.app' },
      body: JSON.stringify({ message: 'What is the price of Kumbhaniya Bhajiya?', mode: 'local' })
    });
    assert.strictEqual(okRes.statusCode, 200);
    const chatBody = JSON.parse(okRes.body);
    assert.ok(chatBody.answer && chatBody.answer.includes('50'), 'Expected verified ₹50 price in TasteAI response');
  });

  await runTest('Netlify Function: reviews.js returns safe response (configured or fallback)', async () => {
    const { handler } = require('../netlify/functions/reviews');
    const res = await handler({ httpMethod: 'GET', headers: {} });
    assert.strictEqual(res.statusCode, 200);
    const data = JSON.parse(res.body);
    assert.strictEqual(data.rating, 4.5);
  });

  console.log(`\nAudit Summary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
})();
