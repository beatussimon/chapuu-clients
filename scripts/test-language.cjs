// Run with Playwright installed. This flow only changes a guest's local preferences.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const host = process.argv[2] || 'http://localhost:5173';
const layouts = [
  [390, 844, 'dark', '/'],
  [320, 600, 'light', '/'],
  [1280, 850, 'light', '/'],
  [360, 790, 'dark', '/login'],
  [360, 790, 'light', '/register'],
];

async function check(browser, [width, height, colorScheme, path]) {
  const page = await browser.newPage({
    viewport: { width, height }, colorScheme, locale: 'en-US', reducedMotion: 'reduce',
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.name));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) errors.push(message.type());
  });
  await page.goto(new URL(path, host).href, { waitUntil: 'domcontentloaded' });
  const drawer = path === '/' && width < 500;
  const dialog = page.locator('#app-more-drawer');
  if (drawer) await page.getByRole('button', { name: 'You', exact: true }).click();
  const scope = drawer ? dialog : page;
  const trigger = scope.getByRole('button', { name: /^(Language|Lugha|语言)/ });
  await trigger.waitFor();
  if (drawer) {
    const theme = dialog.getByRole('switch', { name: 'Dark mode' });
    const themeBox = await theme.boundingBox();
    const languageBox = await trigger.boundingBox();
    assert(Math.abs(themeBox.y + themeBox.height - languageBox.y) <= 1);
    assert.equal(await dialog.locator('select').count(), 0);
  }
  const options = scope.locator('[role="group"] button[aria-pressed]');
  await trigger.click();
  assert.equal(await options.count(), 4);
  await options.filter({ hasText: 'English' }).click();
  await trigger.click();
  assert.equal(await options.filter({ hasText: 'English' }).getAttribute('aria-pressed'), 'true');
  const rect = await options.first().boundingBox();
  assert(rect.x >= 0 && rect.x + rect.width <= width + 1);
  await page.keyboard.press('Escape');
  assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
  if (drawer) assert(await dialog.isVisible());
  for (const [choice, language] of [['sw', 'sw'], ['zh-Hans', 'zh-Hans'], ['auto', 'en']]) {
    await trigger.click();
    const option = choice === 'auto' ? options.last() : options.and(page.locator('[lang="' + choice + '"]'));
    await option.click();
    await page.waitForFunction(lang => document.documentElement.lang === lang, language);
    assert.equal(await page.evaluate(() => localStorage.getItem('chapuu.language')), choice);
  }
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  assert.deepEqual(errors, []);
  console.log('Passed', width, path, colorScheme);
  await page.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const layout of layouts) await check(browser, layout);
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error.name, 'Language check failed', error.stack?.match(/test-language\.cjs:\d+/)?.[0]);
  process.exitCode = 1;
});
