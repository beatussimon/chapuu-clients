// Offline scenarios, using only synthetic accounts and local catalog photographs.
const { resolve } = require('node:path');
const assert = require('node:assert/strict');
module.exports = async function homePreview({ browser, bundle, out }) {
  const errors = [];

  for (const [locale, theme, width, height, signedIn] of [
    ['en-US', 'dark', 390, 844],
    ['sw-TZ', 'light', 360, 740],
    ['zh-CN', 'dark', 360, 740],
    ['en-GB', 'light', 320, 568],
    ['en-US', 'dark', 390, 844, true],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      colorScheme: theme,
      locale,
      deviceScaleFactor: 1,
    });
    page.setDefaultTimeout(8000);
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.log(e.message.slice(0, 220));
    });
    page.on('console', (m) => {
      if (['warning', 'error'].includes(m.type()))
        errors.push(m.text().slice(0, 160));
    });
    const survey = process.argv.includes('--preferences');
    if (survey && !signedIn) {
      await page.close();
      continue;
    }
    let profile = survey
      ? { configured: false }
      : {
          foods: [],
          drinks: [],
          allergies: [],
          diet: 'any',
          radius_km: 5,
          other_allergy: '',
          configured: true,
        };
    const urls = [];
    const submissions = [];
    const requests = [];
    const favorites = new Set();
    const item = {
      id: 1,
      public_id: 'example',
      name: 'Fresh mangoes',
      store_name: 'Chapuu Market',
      store_id: 2,
      price: '3500.00',
      options: [],
      computed_is_available: true,
    };
    const shops = [
      ['Upanga Artisan Caf\u00e9', 'upanga_artisan_cafe'],
      ['Pizza Palace', 'pizza_palace'],
      ['Swahili Delights', 'swahili_delights_and_biryani'],
      ['Fresh Mart', 'green_garden_fresh_mart_and_salads'],
      ['Chapuu Daily', 'chapuu_daily_supermarket'],
    ].map(([name, img], id) => ({
      id: id + 1,
      name,
      image_url: '/media/stores/' + img + '.jpg',
      distance_km: 0.8 + id * 0.6,
      is_open: true,
      store_type: id >= 3 ? 'SHOP' : 'RESTAURANT',
    }));
    const plates = [
      ['Smash burger', 'double_cheese_smash_burger', 9500, 0],
      ['Chicken pizza', 'chicken_supreme_pizza_large', 16000, 1],
      ['Chicken biryani', 'zanzibar_chicken_biryani', 12000, 2],
      ['Avocado toast', 'artisan_sourdough_avocado_toast', 8000, 0],
      ['California rolls', 'crispy_california_roll_8_pcs', 14500, 2],
      ['Red apples', 'red_sweet_crisp_apples_pack_of_4', 6000, 4],
      ['Chicken salad', 'avocado_chicken_caesar_salad', 10500, 3],
      ['Iced macchiato', 'iced_vanilla_caramel_macchiato', 5500, 0],
      ['Cold brew', 'cold_brew_tanzania_peaberry_coffee', 5000, 0],
      ['Garlic bread', 'cheesy_garlic_bread_sticks', 6000, 1],
      ['Spicy ramen', 'spicy_tokyo_chicken_ramen', 14000, 2],
    ].map(([name, img, price, n], id) => ({
      ...item,
      id: id + 1,
      has_options: id === 1,
      is_active: true,
      store_is_business: n % 2 === 0,
      distance_km: 1 + n * 0.3,
      public_id: 'dish-' + (id + 1),
      name,
      store_id: n + 1,
      store_name: shops[n].name,
      price: String(price),
      image_url: '/media/products/' + img + '.jpg',
      estimated_prep_time_minutes: 10 + (id % 6),
      rating: 4.9 - (id % 5) * 0.1,
      times_ordered: 104 - id * 6,
      review_count: 12 + id,
      store_is_open: true,
    }));
    if (survey) {
      plates[5].is_vegan = true;
    }
    const catalogId = (n) =>
      '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
    const choices = {
      foods: [
        'Biryani & Swahili',
        'Bites',
        'Bites & Snacks',
        'Burgers',
        'Dessert & Bakery',
        'Pizza',
        'Salads & Healthy',
        'Shops & Groceries',
        'Sushi & Asian',
      ].map((name, i) => ({ name, id: catalogId(i + 1) })),
      drinks: [
        'Chai ya Maziwa ya Tangawizi & Maandazi',
        'Coca-Cola Original (500ml Pet)',
        'Cold Brew Tanzania Peaberry Coffee',
        'Green Detox Cold-Pressed Juice',
        'Highland Pure Drinking Water (1.5L)',
        'Iced Vanilla Caramel Macchiato',
        'Oreo Crunch Thick Milkshake',
      ].map((name, i) => ({ name, id: catalogId(21 + i) })),
    };
    if (survey) {
      plates[1].category_public_id = catalogId(6);
      plates[2].category_public_id = catalogId(1);
      plates[8].public_id = catalogId(23);
    }
    const feed = {
      quick_bites: [0, 1, 2, 3, 4, 7, 8, 9, 10, 6, 5].map((i) => plates[i]),
      popular_dishes: plates,
      highly_rated: [...plates].sort((a, b) => b.rating - a.rating),
      top_stores: shops,
    };

    await page.route('**/*', async (r) => {
      const u = new URL(r.request().url());
      if (u.pathname === '/')
        return r.fulfill({
          contentType: 'text/html',
          body: '<!doctype html><meta charset=utf-8><style>body{margin:0}#root{height:100dvh;display:flex;flex-direction:column}</style><div id="root"></div>',
        });
      if (u.hostname !== '127.0.0.1') return r.abort();
      const path = u.pathname;
      urls.push(u.href);
      if (path.includes('/preferences/')) {
        if (r.request().method() === 'PUT')
          profile = { configured: true, ...r.request().postDataJSON() };
        return r.fulfill({ json: profile });
      }
      if ([...shops, ...plates].some((it) => it.image_url === path)) {
        if (!process.env.CHAPUU_PREVIEW_MEDIA)
          return r.fulfill({ status: 404 });
        return r.fulfill({
          path: resolve(process.env.CHAPUU_PREVIEW_MEDIA, path.slice(7)),
        });
      }
      if (path.includes('/favorite/')) {
        requests.push(r.request().method());
        return r.fulfill({ json: { saved: true } });
      }
      if (path.includes('/favorites/')) {
        const method = r.request().method();
        requests.push(method);
        if (method === 'POST')
          favorites.add(r.request().postDataJSON().store_id);
        if (method === 'DELETE')
          favorites.delete(Number(u.searchParams.get('store_id')));
        const pageIndex = Number(u.searchParams.get('page') || 1) - 1;
        const available = shops.filter((s) => favorites.has(s.id));
        return r.fulfill({
          json: {
            results: available.slice(pageIndex, pageIndex + 1),
            next: pageIndex + 1 < available.length ? 'next' : null,
          },
        });
      }
      if (u.searchParams.has('favorites'))
        return r.fulfill({ json: [plates[0]] });
      const params = u.searchParams;
      if (params.get('choices')) return r.fulfill({ json: choices });
      if (path.includes('/categories/'))
        return r.fulfill({
          json: ['Burgers', 'Pizza', 'Drinks', 'Breakfast', 'Salads'].map(
            (name, id) => ({ id: id + 1, name }),
          ),
        });
      if (path.includes('/stores/1/'))
        return r.fulfill({
          json: {
            ...shops[0],
            checkout_prices: [plates[0]],
            payment_methods: [
              {
                id: 1,
                provider: 'Test Pay',
                account_number: '000 000 000',
                account_name: shops[0].name,
                is_active: true,
              },
            ],
          },
        });
      if (path.includes('/orders/') && r.request().method() === 'POST') {
        const raw = r.request().postDataBuffer().toString();
        submissions.push({
          raw,
          key: r.request().headers()['idempotency-key'],
        });
        return r.fulfill({
          status: 201,
          json: { id: 'sample', code: 'CHP-DEMO-001' },
        });
      }
      if (path.includes('/orders/'))
        return r.fulfill({
          json: [
            {
              id: 2,
              store_name: 'Pizza Palace',
              code: 'CHP-14DEC26-10234',
              state: 'PREPARING',
              total_amount: '16000',
            },
          ],
        });
      if (path.includes('/search/')) {
        const type = params.get('store_type'),
          category = params.get('category_name'),
          q = params.get('q') || '';
        const products = plates.filter(
          (p, i) =>
            (!params.get('diet') || p.is_vegan) &&
            p.name.toLowerCase().includes(q) &&
            (!type || shops[p.store_id - 1].store_type === type) &&
            (!category || i === 7),
        );
        const stores = shops.filter((s) =>
          products.some((p) => p.store_id === s.id),
        );
        return r.fulfill({ json: { results: { products, stores } } });
      }
      if (params.get('collection'))
        return r.fulfill({ json: { results: feed.quick_bites } });
      if (path.includes('dish-2/')) return r.fulfill({ json: plates[1] });
      if (path.includes('/products/'))
        return r.fulfill({
          json: params.get('store')
            ? plates.filter((p) => p.store_id == params.get('store'))
            : plates[0],
        });
      if (path.includes('/billboard/'))
        await new Promise((r) => setTimeout(r, 690));
      const json = path.includes('token/')
        ? { access: 'test', refresh: 'test' }
        : path.includes('/me/')
          ? {
              username: 'demo',
              first_name: 'Demo',
              id: 1,
              role: 'CUSTOMER',
              public_id: 'test-user',
            }
          : path.includes('/products/')
            ? item
            : feed;
      return r.fulfill({ json });
    });
    await page.goto('http://127.0.0.1:8000/');
    await page.evaluate(() => (window.permission = true));
    await page.addScriptTag({ content: bundle });
    async function capture(name, delay = 460) {
      await page.waitForTimeout(delay);
      const dims = await page.evaluate(() => [
        document.body.scrollWidth,
        document.body.scrollHeight,
      ]);
      console.log(name, dims);
      await page.screenshot({
        path: resolve(out, 'Chapuu-discover-' + name + '.png'),
      });
      assert.ok(dims[0] <= width);
    }
    const tap = async (s) => page.getByText(s, { exact: true }).first().click();
    await page
      .getByText(
        locale === 'sw-TZ'
          ? 'Gundua Chapuu'
          : locale === 'zh-CN'
            ? '\u63a2\u7d22 Chapuu'
            : 'Explore Chapuu',
        { exact: true },
      )
      .first()
      .waitFor();
    const checkNavigation = async () => {
      const name =
        locale === 'sw-TZ'
          ? 'Tafuta'
          : locale === 'zh-CN'
            ? '\u641c\u7d22'
            : 'Search';
      const tabs = page.getByRole('tab');
      assert.equal(await tabs.count(), signedIn ? 5 : 3);
      assert.equal(await tabs.nth(1).innerText(), name);
      assert.equal(
        await page.getByRole('button', { name, exact: true }).count(),
        0,
      );
      assert.equal(await page.getByRole('textbox').count(), 0);
      const rect = await tabs.nth(1).boundingBox();
      assert.ok(
        rect && rect.y >= height - 90,
        'Search belongs in the bottom navigation',
      );
    };
    async function checkShelves(count, columns) {
      for (const label of ['quick', 'popular', 'rated']) {
        const covers = page
          .getByTestId('shelf-' + label)
          .getByTestId('product-cover');
        const geometry = await covers.evaluateAll((nodes) =>
          nodes.map((el) => el.getBoundingClientRect().x),
        );
        assert.equal(geometry.length, count, label + ' product count');
        assert.equal(new Set(geometry).size, columns, label + ' column count');
      }
    }
    if (signedIn) {
      const button = (name) => page.getByRole('button', { name, exact: true });
      const tab = (name) => page.getByRole('tab', { name, exact: true });
      const see = async (name) =>
        page
          .getByText(name, { exact: true })
          .filter({ visible: true })
          .first()
          .waitFor();
      await tap('Sign in');
      await page.getByLabel('Username', { exact: true }).fill('demo');
      await page.getByLabel('Password', { exact: true }).fill('testaccount');
      await button('Sign in').click();
      if (survey) {
        await see('How far is nearby?');
        await tap('Continue');
        await see('Select an answer to continue.');
        await tap('10 km');
        await tap('Vegan');
        await capture('pref-distance');
        await tap('Continue');
        await tap('Pizza');
        await tap('Biryani & Swahili');
        await capture('pref-food');
        await tap('Continue');
        await tap('Cold Brew Tanzania Peaberry Coffee');
        await tap('Green Detox Cold-Pressed Juice');
        await capture('pref-drinks');
        await tap('Continue');
        await tap('Peanuts');
        await tap('Milk');
        await capture('pref-allergies');
        assert.equal(profile.configured, false);
        await tap('Save and explore');
        await page.getByText(/all set!/).waitFor();
        await capture('pref-pulse', 380);
        await page.getByText(/all set!/).waitFor({ state: 'hidden' });
        await see('Chicken pizza');
        assert.deepEqual(profile, {
          configured: true,
          foods: [catalogId(6), catalogId(1)],
          drinks: [catalogId(23), catalogId(24)],
          diet: 'vegan',
          radius_km: 10,
          allergies: ['peanuts', 'milk'],
          other_allergy: '',
        });
        assert.ok(
          urls.some(
            (url) => url.includes('/billboard/') && url.includes('radius=10'),
          ),
        );
        await capture('pref-home');
        assert.match(
          await page.getByTestId('shelf-quick').innerText(),
          /Red apples[\s\S]*Chicken pizza/,
        );
        await tab('Search').click();
        await tap('Vegan');
        await page.waitForTimeout(650);
        assert.ok(
          urls.some(
            (url) =>
              url.includes('/search/') &&
              url.includes('diet=vegan') &&
              url.includes('radius=10'),
          ),
        );
        await see('Red apples');
        assert.equal(
          await page
            .getByText('Avocado toast', { exact: true })
            .filter({ visible: true })
            .count(),
          0,
        );
        await capture('pref-search');
        await tab('Home').click();
        await button('Add to cart Smash burger').first().click();
        await see('1 in cart');
        await page.getByRole('tab', { name: /Cart/ }).click();
        const consent = page.getByRole('checkbox', {
          name: 'Share my allergies with this store for this order',
        });
        await tap('Review order');
        await see('Allergic to: Peanuts, Milk');
        assert.equal(await consent.isChecked(), false);
        await consent.click();
        await capture('pref-checkout');
        await button('Close').click();
        await tap('Review order');
        await see('Allergic to: Peanuts, Milk');
        assert.equal(await consent.isChecked(), false);
        await consent.click();
        await page
          .getByLabel('Transaction ID or payment message')
          .fill('TEST-ONLY');
        await tap('Attach payment receipt');
        await tap('Place order');
        await see('Waiting for the store to confirm payment.');
        assert.equal(submissions.length, 1);
        assert.match(submissions[0].raw, /Allergic to: Peanuts, Milk/);
        assert.ok(submissions[0].key);
        await tab('Home').click();
        await button('Add to cart Smash burger').first().click();
        await see('1 in cart');
        await page.getByRole('tab', { name: /Cart/ }).click();
        await tap('Review order');
        assert.equal(await consent.isChecked(), false);
        await page
          .getByLabel('Transaction ID or payment message')
          .fill('TEST-ONLY-2');
        await tap('Attach payment receipt');
        await tap('Place order');
        await see('Waiting for the store to confirm payment.');
        assert.equal(submissions.length, 2);
        assert.doesNotMatch(submissions[1].raw, /allergy|peanuts|milk/i);
        assert.notEqual(submissions[1].key, submissions[0].key);
        await page.close();
        continue;
      }
      await see('Smash burger');
      await checkNavigation();
      await capture('account');
      await tab('Search').click();
      await page.getByRole('textbox').waitFor();
      assert.equal(await tab('Search').getAttribute('aria-selected'), 'true');
      await tab('Home').click();
      await checkNavigation();
      await button('Save Smash burger').first().click();
      await button('Unsave Smash burger').first().waitFor();
      await button('Add to cart Smash burger').first().click();
      await see('1 in cart');
      await capture('added');
      await button('Choose Chicken pizza').first().click();
      await see('Add to cart');
      await button('Close').click();
      await button('Save Upanga Artisan Caf\u00e9').click();
      await button('Unsave Upanga Artisan Caf\u00e9').waitFor();
      await button('Save Pizza Palace').click();
      await button('Unsave Pizza Palace').waitFor();
      await button('Favorites').click();
      await see('Smash burger');
      await see('Upanga Artisan Caf\u00e9');
      await button('Load more').click();
      await button('Unsave Pizza Palace').click();
      await button('Unsave Upanga Artisan Caf\u00e9').waitFor();
      await capture('favorites');
      await button('Unsave Smash burger').click();
      await button('Unsave Upanga Artisan Caf\u00e9').click();
      await see('Tap a heart to save a dish or store.');
      assert.deepEqual(requests, [
        'PUT',
        'POST',
        'POST',
        'GET',
        'GET',
        'DELETE',
        'GET',
        'DELETE',
        'DELETE',
      ]);
      await tab('Home').click();
      await see('Active orders');
      await tap('Active orders');
      await see('Pizza Palace \u00b7 CHP-14DEC26-10234');
      await page.close();
      continue;
    }
    await tap(
      locale === 'sw-TZ'
        ? 'Gundua Chapuu'
        : locale === 'zh-CN'
          ? '\u63a2\u7d22 Chapuu'
          : 'Explore Chapuu',
    );
    if (locale === 'en-US') {
      await page.getByText('Quick Bites').first().waitFor();
      await capture('loading', 100);
    }
    await page.getByText('Smash burger', { exact: true }).first().waitFor();
    await checkNavigation();
    await capture(locale);
    await checkShelves(6, 2);
    if (locale === 'en-US') {
      // Extend only the height to record all three phone rows in a single screenshot.
      await page.setViewportSize({ width, height: 1170 });
      await capture('full-section');
      for (const [w, count, columns] of [
        [768, 6, 3],
        [1024, 10, 5],
        [width, 6, 2],
      ]) {
        await page.setViewportSize({ width: w, height });
        await page.waitForFunction(
          (expected) =>
            document.querySelectorAll(
              '[data-testid="shelf-quick"] [data-testid="product-cover"]',
            ).length === expected,
          count,
        );
        await page.waitForFunction(
          (expected) =>
            new Set(
              Array.from(
                document.querySelectorAll(
                  '[data-testid="shelf-quick"] [data-testid="product-cover"]',
                ),
                (el) => el.getBoundingClientRect().x,
              ),
            ).size === expected,
          columns,
        );
        await checkShelves(count, columns);
      }
    }
    const covers = await page
      .locator(
        '[data-testid="product-cover"]:visible,[data-testid="store-cover"]:visible',
      )
      .evaluateAll((nodes) =>
        nodes.map((el) => [el.clientWidth, el.clientHeight]),
      );
    assert.ok(covers.length > 2);
    assert.ok(covers.every(([w, h]) => w === h && w > 100));
    assert.equal(covers[0][0], Math.floor((width - 48) / 2));
    if (locale === 'en-US') {
      const button = (name) => page.getByRole('button', { name, exact: true });
      const searchTab = page.getByRole('tab', { name: 'Search', exact: true });

      const back = async () => button('Back').click();
      const see = async (name) =>
        page
          .getByText(name, { exact: true })
          .filter({ visible: true })
          .first()
          .waitFor();
      await button('Show all Quick Bites').click();
      await see('Avocado toast');
      await capture('quick');
      await back();
      await button('Restaurants').click();
      await see('Spicy ramen');
      await capture('food');
      await back();
      await button('Stores').click();
      await see('Red apples');
      await capture('stores');
      await back();
      await searchTab.click();
      await page.getByRole('textbox').waitFor();
      await button('Drinks').click();
      await see('Iced macchiato');
      await capture('drinks');
      await back();
      await searchTab.click();
      await page.getByRole('textbox').waitFor();
      assert.equal(await searchTab.getAttribute('aria-selected'), 'true');
      const input = page.getByRole('textbox');
      await input.fill('burger');
      await see('Smash burger');
      await capture('search');
      await input.fill('unknown');
      await see('Nothing found here yet.');
      await capture('empty');
      await button('Search within 15 km').click();
      await see('Return to 5 km');
      await back();
      await see('Quick Bites');
      await checkNavigation();
      await page.getByText('Smash burger', { exact: true }).first().click();
      await see('Sign in to continue with your cart.');
      await button('Close').click();
      await see('Quick Bites');
    }
    await page.close();
  }
  console.log('errors', errors);
  assert.equal(errors.length, 0);
};
