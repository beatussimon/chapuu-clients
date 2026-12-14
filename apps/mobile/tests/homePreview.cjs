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
    const journey = process.argv.includes('--journey');
    const survey = process.argv.includes('--preferences');
    if ((journey || survey) && !signedIn) {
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
    let productMode = 'normal';
    const posted = [];
    let showBooking = false;
    const booking = {
      id: 2,
      public_id: 'sample-booking',
      store: 1,
      store_name: 'Upanga Artisan Caf\u00e9',
      reservation_time: new Date(Date.now() + 86400000).toISOString(),
      guest_count: 2,
      duration_minutes: 90,
      status: 'CONFIRMED',
      verified_at: new Date().toISOString(),
      table_number: '8',
      can_modify: true,
      deposit_amount: '5000',
      payment_numbers: [],
    };

    const completed = {
      id: 300,
      allergy_note: 'PRIVATE_NOTE',
      delivery_code: 'PRIVATE_PIN',
      store: 1,
      state: 'COMPLETED',
      fulfillment_mode: 'PICKUP',
      store_name: 'Upanga Artisan Caf\u00e9',
      code: 'CHP-12DEC26-10237',
      total_amount: '9500',
      created_at: '2026-12-12T10:13:00Z',
      updated_at: '2026-12-12T10:20:00Z',
      items: [
        {
          id: 71,
          product: { id: 1, name: 'Smash burger' },
          quantity: 1,
          unit_price: '9500',
        },
      ],
    };
    const multi = {
      ...completed,
      id: 301,
      code: 'CHP-12DEC26-10238',
      total_amount: '17500',
      items: [
        ...completed.items,
        {
          id: 72,
          product: { id: 4, name: 'Avocado toast' },
          quantity: 1,
          unit_price: '8000',
        },
      ],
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
    if (journey) {
      Object.assign(shops[0], {
        handle: 'upanga-artisan',
        location: 'Upanga',
        contact_phone: '000000000',
        working_hours: '08:00 – 23:00',
        accepts_reservations: true,
        is_business: true,
        avg_rating: 4.5,
        review_count: 2,
        requires_table_for_dine_in: true,
      });
      for (const [i, p] of plates.entries())
        p.category_name =
          i === 0 ? 'Burgers' : i === 3 ? 'Breakfast' : 'Drinks';
      Object.assign(plates[0], {
        avg_rating: 5,
        rating: 5,
        review_count: 1,
        description:
          'Two seared patties, melted cheese and pickles on a toasted brioche bun.',
        volume_prices: [{ min_quantity: 3, unit_price: '8400' }],
      });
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
      if (journey && path.endsWith('/reservations/policy/'))
        return r.fulfill({
          json: {
            id: 1,
            name: booking.store_name,
            hours: '08:00 - 23:00',
            tables: 5,
            policy: { enabled: true, deposit: '5000' },
            payment_numbers: [
              { provider: 'Sample', account_number: '0000000000' },
            ],
          },
        });
      if (journey && path.endsWith('/reservations/sample-booking/'))
        return r.fulfill({ json: booking });
      if (journey && showBooking && path.endsWith('/reservations/'))
        return r.fulfill({
          json: { results: [booking], count: 1, next: null },
        });
      if (journey && path.endsWith('/related/'))
        return r.fulfill({
          json: {
            results: plates
              .filter((p) => p.store_id === 1 && p.id !== 1)
              .slice(0, 3),
          },
        });
      if (journey && path.endsWith('/reservations/'))
        return r.fulfill({ json: { count: 0, results: [], next: null } });
      if (journey && path.endsWith('/system-support/'))
        return r.fulfill({
          json: {
            support_email: 'support@example.test',
            support_phone: '0000000000',
            support_whatsapp: '0000000000',
          },
        });
      if (journey && path.endsWith('/currencies/regional/'))
        return r.fulfill({
          json: { per_tzs: { KES: 0.05 }, date: '2026-12-10' },
        });
      if (path.endsWith('/orders/sample/'))
        return r.fulfill({
          json: {
            id: 71,
            public_id: 'sample',
            code: 'CHP-DEMO-001',
            store_name: 'Upanga Artisan Caf\u00e9',
            state: 'AWAITING_PAYMENT',
            store_phone: '0000000000',
            total_amount: '9500',
            fulfillment_mode: 'PICKUP',
            items: [
              {
                id: 4,
                quantity: 1,
                product: { id: 1, name: 'Smash burger' },
                unit_price: '9500',
              },
            ],
          },
        });
      if (path === '/media/demo.svg')
        return r.fulfill({
          contentType: 'image/svg+xml',
          body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96"><rect width="96" height="96" fill="#ffce80"/><circle cx="48" cy="36" r="33" fill="#37202b"/><circle cx="53" cy="15" r="15" fill="#41242c"/><path d="M6 96Q9 69 44 68Q85 65 90 96Z" fill="#176958"/><path d="M37 58V73Q49 86 59 73V58" fill="#93533e"/><path d="M23 39Q42 39 54 21Q60 35 73 38V48A25 25 0 0 1 23 48Z" fill="#b86c4b"/><circle cx="37" cy="46" r="3" fill="#301722"/><circle cx="59" cy="46" r="3" fill="#301722"/><path d="M39 56Q48 66 57 56Z" fill="white"/></svg>',
        });
      if (!journey && path.includes('/reviews/'))
        return r.fulfill({ json: { count: 0, results: [], next: null } });
      if (
        journey &&
        path.includes('/orders/') &&
        (u.searchParams.has('history') ||
          path.endsWith('/300/') ||
          path.endsWith('/301/'))
      )
        return r.fulfill({
          json: u.searchParams.has('history')
            ? [completed, multi]
            : path.endsWith('/301/')
              ? multi
              : completed,
        });
      if (journey && path.includes('/reviews/')) {
        if (r.request().method() === 'POST') {
          const entry = r.request().postDataJSON();
          posted.push(entry);
          completed.feedback = [{ id: 19, ...entry }];
          completed.has_review = true;
          return r.fulfill({ status: 201, json: { id: 19, ...entry } });
        }
        if (u.searchParams.has('product') && productMode === 'empty')
          return r.fulfill({
            json: { count: 0, results: [], star_counts: {}, next: null },
          });
      }
      if (
        journey &&
        path.includes('/reviews/') &&
        u.searchParams.has('product')
      )
        return r.fulfill({
          json: {
            count: 1,
            star_counts: { 5: 1 },
            next: null,
            results: [
              {
                id: 10,
                rating: 5,
                customer_name: 'Amina K.',
                product_name: 'Smash burger',
                comment:
                  'The edges were crispy and the bun stayed soft. Ready when I arrived.',
                created_at: '2026-12-07T11:19:00Z',
              },
            ],
          },
        });
      if (journey && path.includes('/reviews/'))
        return r.fulfill({
          json: {
            count: 2,
            star_counts: { 5: 1, 4: 1 },
            results: [
              {
                id: 10,
                rating: 5,
                customer_name: 'Amina K.',
                product_name: 'Smash burger',
                comment:
                  'The edges were crispy and the bun stayed soft. Ready when I arrived.',
                created_at: '2026-12-07T11:19:00Z',
              },
              {
                id: 11,
                rating: 4,
                customer_name: 'Salim M.',
                product_name: 'Cold brew',
                comment: 'Smooth and strong. I would get it again.',
                created_at: '2026-12-05T10:00:00Z',
              },
            ],
            next: null,
          },
        });
      if (journey && path.endsWith('/tables/'))
        return r.fulfill({
          json: [{ id: 8, number: '8', is_active: true, capacity: 4 }],
        });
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
      if (
        journey &&
        productMode === 'empty' &&
        path.includes('/products/') &&
        !params.has('store')
      )
        return r.fulfill({
          json: {
            ...plates.find((p) => p.name === 'Avocado toast'),
            avg_rating: null,
            rating: null,
            review_count: 0,
          },
        });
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
              first_name: journey ? 'Asha' : 'Demo',
              ...(journey
                ? {
                    profile_picture: '/media/demo.svg',
                    review_display_name: 'Asha M.',
                    last_name: 'Moshi',
                    email: 'sample@example.test',
                    phone_number: '000000000',
                    loyalty_points: 20,
                  }
                : {}),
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
    const checkHomeMark = async () => {
      const mark = page.getByRole('tab').first().locator('svg');
      const original = require('node:fs').readFileSync(
        resolve(__dirname, '../../web/src/assets/chapuu-home.svg'),
        'utf8',
      );
      const paths = [...original.matchAll(/ d="([^"]+)"/g)].map((m) =>
        m[1].replace(/\s+/g, ' '),
      );
      assert.deepEqual(
        await mark
          .locator('path')
          .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('d'))),
        paths,
      );
      assert.equal(
        await mark.locator('mask g').getAttribute('transform'),
        original.match(/transform="([^"]+)"/)[1],
      );
      assert.equal(
        await mark
          .locator('path[mask]')
          .evaluate((el) => getComputedStyle(el).fill),
        await page
          .getByRole('tab')
          .first()
          .locator('div[dir]')
          .last()
          .evaluate((el) => getComputedStyle(el).color),
      );
    };
    const checkNavigation = async () => {
      await checkHomeMark();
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
        await capture('confirmation');
        await tap('Preview SMS');
        await tap('Copy message');
        await see('Copied');
        assert.doesNotMatch(
          await page.evaluate(() => window.copied),
          /peanuts|milk|TEST-ONLY|allergic/i,
        );
        await capture('sms');
        await tap('Keep browsing');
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
        await tap('Track order');
        await see('CHP-DEMO-001');
        await capture('track-live');
        assert.equal(submissions.length, 2);
        assert.doesNotMatch(submissions[1].raw, /allergy|peanuts|milk/i);
        assert.notEqual(submissions[1].key, submissions[0].key);
        await page.close();
        continue;
      }
      await see('Smash burger');
      if (journey) {
        await checkNavigation();
        await tab('You').locator('img').first().waitFor({ state: 'attached' });
        await capture('chapuu-home');
        await tab('Search').click();
        await page.getByRole('textbox').fill('burger');
        await button('Filters').click();
        await tap('Products');
        await tap('Nearest first');
        await tap('10 km');
        await capture('filters');
        await tap('TSh 10,000');
        await tap('15 min');
        await capture('budget');
        await button('Show results').click();
        await see('Smash burger');
        assert.ok(
          urls.some((u) =>
            [
              'type=products',
              'max_price=10000',
              'max_prep=15',
              'sort=distance',
              'radius=10',
            ].every((v) => u.includes(v)),
          ),
        );
        await capture('filtered');
        await tab('Home').click();
        await see('Quick Bites');
        await page.getByTestId('store-cover').first().click();
        await see('Reserve a table');
        await capture('store');
        await tap('Reserve a table');
        await see('Guests');
        await capture('reserve');
        await button('Back').last().click();
        await button('View photo').last().click();
        await see('Gallery · 1 / 1');
        await capture('photo');
        await button('Close').last().click();
        await tap('Info');
        await capture('store-info');
        await tap('Menu');
        await page.getByTestId('store-rating').click();
        await see('Amina K.');
        await capture('reviews');
        await button('Close').click();
        await page.getByLabel('Search this store').fill('Smash');
        await page
          .getByText('Smash burger', { exact: true })
          .filter({ visible: true })
          .first()
          .click();
        await see('Add to cart');
        await capture('product');
        await page.getByTestId('product-rating').click();
        await see('Product reviews');
        await see('Amina K.');
        await page.waitForTimeout(480);
        await capture('product-reviews');
        await see('Related products');
        await page
          .getByText('Related products', { exact: true })
          .scrollIntoViewIfNeeded();
        await capture('related');
        assert.equal(await page.getByText('Salim M.').count(), 0);
        await button('Add to cart').click();
        await see('Review order');
        await capture('bag');
        await tap('Edit item');
        await see('Update cart');
        await page.getByTestId('tier-3').click();
        await see('TSh 25,200');
        await button('Update cart').click();
        await see('Review order');
        await see('TSh 25,200');
        await capture('edited');
        await button('Scan QR code').click();
        await page.waitForFunction(() => !!window.scan);
        await capture('scanner');
        await page.evaluate(() =>
          window.scan('https://chapuu.com/scan?store=1&table=8'),
        );
        await see('Table 8');
        await page.getByLabel('Search this store').fill('Smash');
        await page.getByTestId('store-rating').click();
        await see('Salim M.');
        await button('Close').click();
        assert.equal(
          await page.getByLabel('Search this store').inputValue(),
          'Smash',
        );
        productMode = 'empty';
        await page.getByLabel('Search this store').fill('Avocado');
        await page
          .getByText('Avocado toast', { exact: true })
          .filter({ visible: true })
          .first()
          .click();
        await page.getByTestId('product-rating').click();
        await see('No reviews for this product yet.');
        await see('Store reviews');
        await see('Salim M.');
        await page.waitForTimeout(520);
        await capture('unrated');
        await page.getByText('Orders', { exact: true }).last().click();
        await see('CHP-12DEC26-10237');
        await page.getByRole('button', { name: /CHP-12DEC26-10238/ }).click();
        await button('Review a product').click();
        await page.getByLabel('Rating out of five 4').click();
        await page.getByLabel('How was this item?').fill('draft for burger');
        await page.getByRole('radio', { name: 'Avocado toast' }).click();
        await see('Select a star rating');
        assert.equal(
          await page.getByLabel('How was this item?').inputValue(),
          '',
        );
        await page.getByLabel('Rating out of five 4').click();
        await see('Very good');
        await capture('review-products');
        await button('Cancel').click();
        await button('Back').click();
        await page.getByRole('button', { name: /CHP-12DEC26-10237/ }).click();
        await button('Review a product').click();
        const rating = (n) =>
          page.getByLabel('Rating out of five ' + n, { exact: true });
        await see('Select a star rating');
        await capture('rating-0');
        const labels = [
          'Dissatisfied',
          'Fair',
          'Just okay',
          'Very good',
          'Perfect',
        ];
        for (let i = 1; i <= 5; i++) {
          await rating(i).click();
          await see(labels[i - 1]);
          const face = page.getByTestId('reaction-' + i);
          await face.waitFor();
          assert.equal(await face.locator('svg circle').count(), 1);
          assert.equal(
            await face.locator('svg ellipse').count(),
            i === 5 ? 0 : 2,
          );
          assert.equal(await face.locator('svg path').count(), i === 5 ? 3 : 1);
          assert.equal(await rating(i).getAttribute('aria-checked'), 'true');
          await capture('rating-' + i, 330);
        }
        await page.getByLabel('How was this item?').fill('discard me');
        await button('Cancel').click();
        assert.equal(posted.length, 0);
        await button('Review a product').click();
        await see('Select a star rating');
        assert.equal(
          await page.getByLabel('How was this item?').inputValue(),
          '',
        );
        await rating(5).click();
        await see('Perfect');
        await page
          .getByLabel('How was this item?')
          .fill('Crispy edges, juicy in the middle. Would order again.');
        await see('Public review by · Asha M.');
        await button('Publish review').scrollIntoViewIfNeeded();
        await capture('write-review');
        await page.setViewportSize({ width: 320, height: 568 });
        await rating(2).click();
        await see('Fair');
        await capture('rating-compact');
        await page.setViewportSize({ width: 390, height: 844 });
        await rating(5).click();
        await see('Perfect');
        await button('Publish review').click();
        await see('Review published');
        assert.deepEqual(posted, [
          {
            store: 1,
            order: 300,
            product: 1,
            rating: 5,
            comment: 'Crispy edges, juicy in the middle. Would order again.',
          },
        ]);
        assert.equal(await button('Publish review').count(), 0);
        await button('Print receipt').click();
        const html = await page.evaluate(() => window.printPreview);
        assert.match(html, /CHP-12DEC26-10237/);
        assert.match(html, /TSh 9,500/);
        assert.doesNotMatch(html, /PRIVATE_NOTE|PRIVATE_PIN/);
        const printed = await browser.newPage();
        await printed.setViewportSize({ width: 390, height: 430 });
        await printed.setContent(html);
        await printed.screenshot({
          path: resolve(out, 'Chapuu-discover-print.png'),
        });
        await printed.close();
        await button('Order again').click();
        await see('Review order');
        await see('TSh 33,600');
        await capture('reorder');
        await tab('Orders').click();
        await see('My reservations');
        await capture('orders');
        await tap('My reservations');
        await see('Browse nearby');
        await capture('my-bookings');
        showBooking = true;
        await button('Back').last().click();
        await tab('You').click();
        await see('Asha M.');
        await capture('profile');
        await button('Edit profile').click();
        await see('Save changes');
        await capture('edit-profile');
        await button('Close').click();
        await tap('My reservations');
        await page
          .getByRole('button', { name: /Upanga Artisan/ })
          .last()
          .waitFor();
        await capture('booking-list');
        await page
          .getByRole('button', { name: /Upanga Artisan/ })
          .last()
          .click();
        await see('Pre-order food');
        await capture('booking-detail');
        const arrival = await page
          .getByText(/ · \d\d:\d\d EAT/)
          .last()
          .innerText();
        await tap('Pre-order food');
        await page.getByLabel('Search this store').waitFor();
        await capture('preorder');
        assert.ok((await page.locator('body').innerText()).includes(arrival));
        await button('Back').last().click();
        await tab('You').click();
        await tap('Read the terms');
        await capture('terms');
        await button('Close').last().click();
        await tap('Help and support');
        await tap('How do I reserve a table?');
        await see('support@example.test');
        await capture('faq');
        await button('Close').last().click();
        await tap('Order alerts');
        await tap('Enable alerts');
        await see('Turn off alerts');
        await capture('alerts');
        await button('Close').click();
        await tap('Display currency');
        await tap('KES · KSh');
        await capture('currency');
        await button('Close').last().click();
        await page.getByRole('tab', { name: /Cart/ }).click();
        await see('KSh 1,680.00');
        await capture('converted');
        await tab('You').click();
        await tap('Display currency');
        await tap('TZS · TSh');
        await button('Close').last().click();
        await tap('Appearance');
        await tap('Light');
        await capture('appearance');
        await button('Close').click();
        await checkHomeMark();
        await capture('profile-light');
        await tab('Home').click();
        await see('Quick Bites');
        await checkNavigation();
        await capture('chapuu-home-light');
        await page.close();
        continue;
      }
      await checkNavigation();
      assert.ok((await tab('You').innerText()).includes('D'));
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
      await see('CHP-14DEC26-10234');
      await see('Pizza Palace');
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
