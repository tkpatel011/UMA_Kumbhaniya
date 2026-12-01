const fs = require('fs');
const path = require('path');

const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const db = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'restaurant_db.json'), 'utf8'));

console.log('--- 1. Checking Database Dishes (Total: ' + db.menu.length + ') ---');
let dbIssues = 0;
for (const dish of db.menu) {
  if (!dish.image || !fs.existsSync(dish.image)) {
    console.error('Missing dish.image:', dish.id, dish.image);
    dbIssues++;
  }
  if (!dish.webp || !fs.existsSync(dish.webp)) {
    console.error('Missing dish.webp:', dish.id, dish.webp);
    dbIssues++;
  }
}
console.log('Database dish asset check issues:', dbIssues);

console.log('--- 2. Checking index.html Media References ---');
const regex = /(?:src|srcset|data-img)="([^"]+)"/g;
let m;
let missingHtmlAssets = 0;
while ((m = regex.exec(indexHtml)) !== null) {
  const s = m[1].split('?')[0].trim();
  if (s && !s.startsWith('http') && !s.startsWith('data:')) {
    if (!fs.existsSync(s)) {
      console.error('Missing asset in index.html:', s);
      missingHtmlAssets++;
    }
  }
}
console.log('index.html missing assets:', missingHtmlAssets);

console.log('--- 3. Verifying TasteAI Answers ---');
const { localClosedDomainEngine } = require('../server/tasteai-core');
const ringRes = localClosedDomainEngine('What is the price of ring bhajiya?');
console.log('Ring Bhajiya QA:', ringRes.answer);

const chikooRes = localClosedDomainEngine('Do you serve chikoo candy?');
console.log('Chikoo Candy QA:', chikooRes.answer);

if (dbIssues > 0 || missingHtmlAssets > 0) {
  console.error('Verification FAILED');
  process.exit(1);
} else {
  console.log('Verification PASSED SUCCESSFUL!');
}
