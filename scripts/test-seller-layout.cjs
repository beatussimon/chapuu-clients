// Run after the web build with the same Playwright installation as test-receipts.cjs.
// Serve only the built files in memory. Deliberately hold the lazy chunk until measured.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

const dist = path.resolve(process.argv[2] || 'apps/web/dist');

async function measure(page) {
  return page.locator('.seller-shell').evaluate(shell => {
    const nav = shell.querySelector('.seller-sidebar');
    const main = nav.nextElementSibling.getBoundingClientRect();
    const rows = nav.querySelector('nav') || nav.lastElementChild;
    return {
      left: main.left, width: main.width, sidebar: nav.offsetWidth,
      rowTops: nav.offsetWidth ? [...rows.children].map(row => row.offsetTop) : [],
      overflow: document.documentElement.scrollWidth > innerWidth,
    };
  });
}

async function check(browser, route, width, business) {
  const page = await browser.newPage({ viewport: { width, height: 850 }, reducedMotion: 'reduce' });
  const profile = { id: 12, username: 'demo', role: 'SELLER', is_business: business };
  await page.addInitScript(currentUser => {
    const token = 'synthetic';
    localStorage.setItem('access_token', token);
    localStorage.setItem('chapuu-storage', JSON.stringify({ version: 0, state: { token, userRole: 'SELLER', currentUser } }));
  }, profile);
  let resume;
  const gate = new Promise(resolve => { resume = resolve; });
  await page.routeWebSocket('**/*', () => {});
  await page.route('**/*', async request => {
    const url = new URL(request.request().url());
    if (url.origin !== 'https://seller.test') return request.abort();
    const name = url.pathname;
    if (name.startsWith('/api/')) {
      const data = name.includes('/me/') ? profile : name.includes('/my_store/')
        ? { id: 2, name: 'Test shop', store_type: 'SHOP', is_open: true, is_business: business } : [];
      return request.fulfill({ json: data });
    }
    if (/\/SellerDashboard-.*\.js$/.test(name)) await gate;
    const file = path.resolve(dist, name === route ? 'index.html' : '.' + name);
    if (!file.startsWith(dist + path.sep) || !fs.existsSync(file)) return request.fulfill({ status: 404 });
    return request.fulfill({ path: file });
  });
  try {
    await page.goto('https://seller.test' + route, { waitUntil: 'domcontentloaded' });
    await page.locator('.seller-sidebar[aria-hidden=true]').waitFor({ state: 'attached', timeout: 10000 });
    const loading = await measure(page);
    assert.equal(loading.sidebar, width >= 1024 ? 208 : 0);
    assert.equal(loading.overflow, false);
    resume();
    await page.locator('aside.seller-sidebar').waitFor({ state: 'attached', timeout: 10000 });
    const ready = await measure(page);
    assert.deepEqual(ready, loading);
    console.log(route, width, business ? 'business' : 'seller', 'aligned', ready.left, ready.width);
  } finally {
    resume();
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [320, 390, 1023, 1024, 1440]) await check(browser, '/seller', width, false);
    for (const width of [390, 1440]) await check(browser, '/seller/locations', width, true);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
