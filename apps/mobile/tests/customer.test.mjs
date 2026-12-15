import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const source = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
// Run the actual TypeScript client code with in-memory native dependencies.
function load(path, mocks = {}) {
  const result = ts.transpileModule(source(path), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const exports = {};
  Function(
    'exports',
    'require',
    result.outputText,
  )(exports, (id) => mocks[id] ?? require(id));
  return exports;
}
const i18n = load('../../../packages/shared/i18n.ts', {
  './orderWords': load('../../../packages/shared/orderWords.ts'),
});
const config = load('../src/config.ts');
test('language preference handles device order, Chinese variants and fallback', () => {
  assert.equal(i18n.resolveLocale('auto', ['fr', 'sw-TZ', 'en-US']), 'sw');
  for (const tag of ['zh-HK', 'zh-CN', 'zh-Hans', 'zh_TW'])
    assert.equal(i18n.resolveLocale('auto', [tag]), 'zh-Hans');
  assert.equal(i18n.resolveLocale('auto', ['fr']), 'en');
  assert.equal(i18n.resolveLocale('sw', ['zh']), 'sw');
  assert.equal(i18n.preference('invalid'), 'auto');
  for (const lang of Object.keys(i18n.languages)) {
    for (const key of i18n.messageKeys)
      assert.ok(i18n.translate(lang, key).trim(), key);
  }
});
test('preview accepts loopback and private endpoints only', () => {
  assert.throws(() => config.localOrigin(''));
  assert.throws(() => config.localOrigin(undefined));
  assert.equal(
    config.localOrigin('http://192.168.1.4:8000'),
    'http://192.168.1.4:8000/',
  );
  for (const host of [
    'https://chapuu.com',
    'http://192.168.0.1.example.com',
    'http://172.32.0.9',
    'http://localhost@chapuu.com',
  ])
    assert.throws(() => config.localOrigin(host));
});
test('native registration includes the current website agreement', () => {
  const sections = JSON.parse(source('../src/agreement.json'));
  const signup = source('../../web/src/pages/Signup.jsx')
    .split('aria-label="Terms and mutual liability policy"')[1]
    .split('{/* Modal Footer */}')[0];
  const actual = [
    ...signup.matchAll(/<section[^>]*>([\s\S]*?)<\/section>/g),
  ].map((section) =>
    [
      ...section[1].matchAll(/<(?:h3|p|li)\b[^>]*>([\s\S]*?)<\/(?:h3|p|li)>/g),
    ].map((line) =>
      line[1]
        .replace(/<[^>]+>/g, '')
        .replace(/\s+/g, ' ')
        .trim(),
    ),
  );
  assert.deepEqual(actual, sections);
});
function session() {
  const map = new Map();
  const module = load('../src/session.ts', {
    './config': config,
    'expo-secure-store': {
      getItemAsync: async (k) => map.get(k),
      setItemAsync: async (k, v) => map.set(k, v),
      deleteItemAsync: async (k) => map.delete(k),
    },
  });
  return { module, map };
}
test('non-customer sign-in never stores a work session', async (t) => {
  const { module, map } = session();
  t.mock.method(globalThis, 'fetch', async (url) =>
    Response.json(
      url.endsWith('/token/')
        ? { access: 'a', refresh: 'b' }
        : { role: 'SELLER' },
    ),
  );
  assert.deepEqual(await module.authenticate('seller', 'test'), { work: true });
  assert.equal(map.size, 0);
  const otherApi = config.API_URL === 'https://chapuu.com/api/'
    ? 'http://127.0.0.1:8000/api/'
    : 'https://chapuu.com/api/';
  await assert.rejects(module.request(otherApi), /Invalid path/);
  await assert.rejects(module.request('https://example.org/api/'), /Invalid path/);
  await assert.rejects(module.request('../admin/'), /Invalid path/);
});
test('two expired requests rotate the token once, then sign-out clears the session', async (t) => {
  const { module, map } = session();
  let refreshes = 0;
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    if (url.endsWith('/token/'))
      return Response.json({ access: 'a', refresh: 'first' });
    if (url.endsWith('/me/'))
      return Response.json({ role: 'CUSTOMER', public_id: 'demo' });
    if (url.endsWith('/refresh/')) {
      refreshes++;
      assert.deepEqual(JSON.parse(opts.body), { refresh: 'first' });
      return Response.json({ access: 'b', refresh: 'second' });
    }
    return Response.json(
      {},
      { status: opts.headers.get('Authorization') === 'Bearer b' ? 200 : 401 },
    );
  });
  await module.authenticate('customer', 'test');
  const results = await Promise.all([
    module.apiFetch('orders/'),
    module.apiFetch('orders/'),
  ]);
  assert.deepEqual(
    results.map((r) => r.status),
    [200, 200],
  );
  assert.equal(refreshes, 1);
  assert.equal(JSON.parse([...map.values()][0]).refresh, 'second');
  await module.signOut();
  assert.equal(map.size, 0);
  await assert.rejects(module.apiFetch('orders/'));
});
test('a late token refresh cannot resurrect a signed-out account', async (t) => {
  const { module, map } = session();
  let started, release;
  const pending = new Promise((resolve) => {
    started = resolve;
  });
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.endsWith('/token/'))
      return Response.json({ access: 'a', refresh: 'first' });
    if (url.endsWith('/me/'))
      return Response.json({ role: 'CUSTOMER', public_id: 'demo' });
    if (url.endsWith('/refresh/'))
      return new Promise((resolve) => {
        release = resolve;
        started();
      });
    return Response.json({}, { status: 401 });
  });
  await module.authenticate('customer', 'test');
  const request = module.apiFetch('orders/');
  await pending;
  await module.signOut();
  release(Response.json({ access: 'new', refresh: 'newer' }));
  await assert.rejects(request);
  assert.equal(map.size, 0);
});
test('each customer gets a distinct on-device cart and guests cannot open one', () => {
  const { storageKey, parseLines } = load('../src/cartRules.ts');
  assert.equal(storageKey(undefined), null);
  assert.equal(storageKey(''), null);
  const local = new Map();
  const line = {
    store: { id: 42 },
    product: { id: 10, store_id: 42 },
    quantity: 2,
  };
  local.set(storageKey('alice'), JSON.stringify([line]));
  assert.deepEqual(parseLines(local.get(storageKey('alice'))), [line]);
  assert.deepEqual(parseLines(local.get(storageKey('bob')) ?? null), []);
  assert.deepEqual(parseLines(null), []);
  assert.throws(() =>
    parseLines(JSON.stringify([{ ...line, store: { id: 43 } }])),
  );
  for (const quantity of [0, 1.5, -1, '1'])
    assert.throws(() => parseLines(JSON.stringify([{ ...line, quantity }])));
});
test('native product and cart prices honor the same stock limits and volume tiers as the website', async () => {
  const { mergeCart, quoteCart } = await import(
    '../../web/src/utils/pricing/productOptions.js'
  );
  const store = { id: 2 };
  const product = {
    store_id: 2,
    id: 3,
    price: '1000',
    volume_prices: [{ min_quantity: 50, unit_price: '800' }],
    requires_inventory: true,
    stock_quantity: 50,
  };
  const line = { product, quantity: 49, store, selected_options: {} };
  const cart = mergeCart([], line);
  assert.equal(quoteCart(cart, store).subtotal, 49000);
  const final = mergeCart(cart, { ...line, quantity: 1 });
  assert.equal(quoteCart(final, store).subtotal, 40000);
  assert.equal(mergeCart(final, { ...line, quantity: 1 }), null);
});

const { resolveArea } = load('../src/location.ts');
test('only rounded coordinates reach the area label provider and local state', async () => {
  const fix = { latitude: -6.79017, longitude: 39.21319, accuracy: 1100 };
  const area = await resolveArea(
    async () => fix,
    async (point) => {
      assert.deepEqual(point, { latitude: -6.79, longitude: 39.21 });
      return 'Ubungo';
    },
  );
  assert.deepEqual(area, { lat: -6.79, lng: 39.21, name: 'Ubungo' });
  assert.deepEqual(
    await resolveArea(
      async () => fix,
      async () => {
        throw Error('offline');
      },
    ),
    { ...area, name: '' },
  );
});
test('unusable readings cannot open the catalog', async () => {
  for (const bad of [
    { latitude: NaN },
    { longitude: 181 },
    { accuracy: 5555 },
    { accuracy: -1 },
    { accuracy: Infinity },
  ]) {
    await assert.rejects(
      resolveArea(
        async () => ({ latitude: 0, longitude: 0, accuracy: 50, ...bad }),
        async () => '',
      ),
      /usable position/,
    );
  }
  await assert.rejects(
    resolveArea(
      async () => {
        throw Error('No signal');
      },
      async () => '',
    ),
    /No signal/,
  );
});

const discovery = load('../src/discoveryData.ts');
test('home collections and typed searches use the same location and filter contract', () => {
  const geo = 'lat=-6.79&lng=39.21&radius=5';
  const options = {
    kind: 'stores',
    open: true,
    rating: true,
    category: 'Food & Drink',
  };
  const query = discovery.discoveryPath(geo, options, ' sliced & hot ');
  const page = discovery.discoveryPath(geo, options, '', 'quick');
  assert.ok(page.startsWith('stats/billboard/?collection=quick&'));
  assert.ok(query.startsWith('search/?'));
  assert.equal(
    new URLSearchParams(query.split('?')[1]).get('q'),
    'sliced & hot',
  );
  for (const path of [query, page]) {
    const params = new URLSearchParams(path.split('?')[1]);
    assert.equal(params.get('store_type'), 'SHOP');
    assert.equal(params.get('radius'), '5');
    assert.equal(params.get('category_name'), 'Food & Drink');
    assert.equal(params.get('min_rating'), '4.5');
    assert.equal(params.get('is_open'), 'true');
  }
  assert.ok(
    discovery
      .discoveryPath(geo, { kind: 'restaurants' }, '')
      .includes('store_type=RESTAURANT'),
  );
});
test('overlapping pages preserve order, refresh prices and keep shops separate', () => {
  const old = {
    products: [
      { id: 1, price: 40 },
      { id: 2, price: 21 },
    ],
    stores: [{ id: 1 }],
  };
  const next = discovery.mergePage(old, {
    results: [
      { id: 2, price: 19 },
      { id: 3, price: 30 },
    ],
  });
  assert.deepEqual(
    next.products.map((p) => p.price),
    [40, 19, 30],
  );
  assert.deepEqual(next.stores, old.stores);
  const more = discovery.mergePage(next, {
    results: { stores: [{ id: 1 }, { id: 3 }] },
  });
  assert.deepEqual(more.stores, [{ id: 1 }, { id: 3 }]);
});
const pref = load('../src/preferencesData.ts');
test('preferences prioritize seller tags and chosen tastes in each shelf without hiding items', () => {
  const food = '10000000-0000-4000-8000-000000000001',
    drink = '10000000-0000-4000-8000-000000000002';
  const rows = [
    { name: 'Pizza', category_public_id: food },
    { name: 'Kahawa', public_id: drink },
    { name: 'Fruit', is_vegan: true },
    { name: 'Vegan cake' },
    { name: 'Pizza', category_public_id: food, is_vegan: true },
  ];
  const p = { ...pref.defaults, diet: 'vegan', foods: [food], drinks: [drink] };
  assert.equal(pref.validPreferences(p), true);
  assert.equal(pref.validPreferences({ ...p, radius_km: 30 }), false);
  assert.equal(pref.validPreferences({ ...p, allergies: ['typo'] }), false);
  assert.deepEqual(pref.rank(rows, p), [
    rows[4],
    rows[2],
    rows[0],
    rows[1],
    rows[3],
  ]);
  assert.deepEqual(pref.rank(rows, pref.defaults), rows);
  assert.deepEqual(pref.rank(undefined, p), []);
  assert.equal(rows[0].name, 'Pizza');
});
test('allergy details require fresh consent and are excluded from discovery queries', () => {
  const p = {
    ...pref.defaults,
    allergies: ['peanuts', 'milk'],
    other_allergy: '  Kiwi  ',
  };
  assert.deepEqual(pref.orderAllergy(p, false), {});
  assert.deepEqual(pref.orderAllergy(p, true), {
    allergy_note: 'Allergic to: Peanuts, Milk, Kiwi',
  });
  assert.deepEqual(pref.orderAllergy(pref.defaults, true), {});
  assert.deepEqual(pref.orderAllergy(p, false), {});
  const { discoveryPath } = load('../src/discoveryData.ts');
  for (const mode of [undefined, 'popular']) {
    const path = discoveryPath(
      'radius=10',
      { ...p, diet: 'vegetarian' },
      '',
      mode,
    );
    assert.ok(path.includes('radius=10&diet=vegetarian'));
    assert.doesNotMatch(path, /Kiwi|milk|peanuts|allerg/i);
  }
});
test('receipt processing keeps only a readable-size result and never deletes the source', async () => {
  const sizes = new Map(),
    deleted = [];
  function picker(bytes) {
    let i = 0;
    return load('../src/receipt.ts', {
      'expo-image-picker': {
        launchImageLibraryAsync: async () => ({
          assets: [{ uri: 'original', width: 1800, height: 3200 }],
        }),
      },
      'expo-file-system': {
        File: class {
          constructor(uri) {
            this.uri = uri;
            this.size = sizes.get(uri);
          }
          delete() {
            deleted.push(this.uri);
          }
        },
      },
      'expo-image-manipulator': {
        SaveFormat: { JPEG: 'jpeg' },
        manipulateAsync: async (source) => {
          assert.equal(source, 'original');
          const uri = 'jpg' + i;
          sizes.set(uri, bytes[i++]);
          return { uri };
        },
      },
    });
  }
  assert.equal(await picker([410000, 285000, 172000]).pickReceipt(), 'jpg2');
  assert.deepEqual(deleted, ['jpg0', 'jpg1']);
  assert.equal(
    await picker([360000, 341000, 321000, 299999]).pickReceipt(),
    'jpg3',
  );
  await assert.rejects(picker([500000, 405000, 310000, 300001]).pickReceipt());
  assert.ok(!deleted.includes('original'));
});
test('QR destinations accept Chapuu links and reject ambiguous tables, embedded credentials and other origins', () => {
  const links = '../../web/src/utils/publicLinks.js';
  const { destination } = load('../src/scanData.ts', { [links]: load(links) });
  const parse = (path) => destination(path, 'http://127.0.0.1:5173');
  const url = 'https://chapuu.com';
  const uuid = '00000000-0000-4000-8000-000000000012';
  for (const path of [
    '/verify/order/',
    '/order/track/',
    '/order/details/',
    '/order/confirmation/',
  ]) {
    assert.deepEqual(parse(url + path + uuid), { order: uuid });
    assert.deepEqual(parse(url + path + '72'), { order: '72' });
    assert.equal(parse(url + path + 'bad'), null);
    assert.equal(parse('https://example.test' + path + uuid), null);
  }
  assert.deepEqual(parse(url + '/@Upanga'), {
    store: '@upanga',
    action: 'menu',
  });
  assert.deepEqual(parse(url + '/products/burger-' + uuid), { product: uuid });
  assert.deepEqual(parse(url + '/scan?store=1&table=8'), {
    store: '1',
    action: 'menu',
    table: '8',
  });
  assert.equal(
    parse(url + '/scan?store=' + uuid + '&action=review').action,
    'review',
  );
  assert.equal(
    parse(url + '/scan?store_id=1&action=reserve').action,
    'reserve',
  );
  for (const value of [
    'https://chapuu.com.example.test/@store',
    'https://fake@chapuu.com/@store',
    'http://chapuu.com/@store',
    url + '/scan?store=1&table=8&table_id=9',
    url + '/scan?store=1&action=review&table=1',
    url + '/scan?store=1&store_id=2',
    url + '/products/../../menu',
    'file:///scan?store=1',
  ])
    assert.equal(parse(value), null);
});

test('production uses only Chapuu HTTPS and a separate install identity', () => {
  const buildConfig = require('../app.config.js');
  const { expo } = require('../app.json');
  const keys = ['EXPO_PUBLIC_CHAPUU_TARGET', 'EXPO_PUBLIC_LOCAL_BACKEND', 'EXPO_PUBLIC_LOCAL_WEB'];
  const old = keys.map((k) => process.env[k]);
  try {
    for (const key of keys) delete process.env[key];
    assert.equal(buildConfig({ config: expo }).android.package, 'com.chapuu.customer.local');
    assert.equal(load('../src/config.ts').API_URL, 'http://127.0.0.1:8000/api/');
    process.env.EXPO_PUBLIC_CHAPUU_TARGET = 'production';
    const app = buildConfig({ config: expo });
    assert.equal(app.android.package, 'com.chapuu.customer');
    assert.equal(app.android.allowBackup, false);
    assert.equal(app.name, 'Chapuu');
    for (const permission of ['RECORD_AUDIO', 'ACCESS_BACKGROUND_LOCATION', 'SYSTEM_ALERT_WINDOW']) {
      assert.ok(app.android.blockedPermissions.includes('android.permission.' + permission));
    }
    process.env.EXPO_PUBLIC_LOCAL_BACKEND = 'http://127.0.0.1:8000';
    process.env.EXPO_PUBLIC_LOCAL_WEB = 'http://192.168.1.55';
    assert.throws(() => buildConfig({ config: expo }), /local endpoint/);
    const prod = load('../src/config.ts');
    assert.equal(prod.WEB_URL, 'https://chapuu.com/');
    assert.equal(prod.API_URL, 'https://chapuu.com/api/');
    process.env.EXPO_PUBLIC_CHAPUU_TARGET = 'typo';
    assert.throws(() => buildConfig({ config: expo }), /Invalid Chapuu/);
  } finally {
    keys.forEach((key, i) => {
      if (old[i] === undefined) delete process.env[key];
      else process.env[key] = old[i];
    });
  }
});
