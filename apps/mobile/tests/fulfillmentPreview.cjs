// Local-only, synthetic pickup, delivery, table, schedule and reservation flows.
const { build } = require('esbuild');
const { chromium } = require('playwright');
const { resolve } = require('node:path');
const assert = require('node:assert/strict');
const out = process.argv[2];
if (!out) throw Error('Provide a local output directory');
const adapters = {
  'expo-secure-store':
    'export const getItemAsync=async k=>k==="chapuu.session.v1"?JSON.stringify({access:"test",refresh:"test"}):null;export const setItemAsync=async()=>{};export const deleteItemAsync=async()=>{};export const WHEN_UNLOCKED_THIS_DEVICE_ONLY=1',
  'expo-crypto': 'export const randomUUID=()=>crypto.randomUUID()',
  'expo-image-picker':
    'export const launchImageLibraryAsync=async()=>({canceled:false,assets:[{uri:"fixture",width:1000,height:1200}]})',
  'expo-image-manipulator':
    'export const SaveFormat={JPEG:"jpeg"};export const manipulateAsync=async()=>({uri:"data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=="})',
  'expo-file-system': 'export class File{size=150000;delete(){}}',
  'expo-image': 'export {Image} from "react-native"',
  'expo-localization':
    'export const getLocales=()=>navigator.languages.map(languageTag=>({languageTag}))',
  'expo-location': `
 export const getForegroundPermissionsAsync=async()=>({granted:true})
 export const requestForegroundPermissionsAsync=getForegroundPermissionsAsync
 export const hasServicesEnabledAsync=async()=>true
 export const getCurrentPositionAsync=async()=>{await new Promise(r=>setTimeout(r,220));return {timestamp:Date.now(),coords:{latitude:-6.79331,longitude:39.21849,accuracy:12}}}
 export const reverseGeocodeAsync=async()=>[{street:"Morogoro Rd",district:"Ubungo",city:"Dar es Salaam"}]; export const Accuracy={High:4}
 `,
  'react-native-safe-area-context':
    'export {View as SafeAreaView} from "react-native"',
  'react-native-reanimated':
    'import {View} from "react-native";export default {View};export const FadeInUp={delay(){return this},duration(){}};export const FadeIn=FadeInUp;export const useReducedMotion=()=>navigator.language!=="en-US"',
};
async function main() {
  const { outputFiles } = await build({
    write: false,
    bundle: true,
    platform: 'browser',
    jsx: 'automatic',
    alias: {
      'react-native': 'react-native-web',
      'lucide-react-native': 'lucide-react',
    },
    loader: { '.png': 'dataurl' },
    define: {
      global: 'globalThis',
      'process.env.NODE_ENV': '"production"',
      'process.env.EXPO_PUBLIC_LOCAL_WEB': 'undefined',
      'process.env.EXPO_PUBLIC_LOCAL_BACKEND': 'undefined',
    },
    plugins: [
      {
        name: 'native-test',
        setup(b) {
          b.onResolve({ filter: /.*/ }, (args) =>
            Object.hasOwn(adapters, args.path)
              ? { namespace: 'mock', path: args.path }
              : undefined,
          );
          b.onLoad({ filter: /.*/, namespace: 'mock' }, (args) => ({
            contents: adapters[args.path],
            loader: 'jsx',
            resolveDir: process.cwd(),
          }));
        },
      },
    ],
    stdin: {
      resolveDir: process.cwd(),
      loader: 'jsx',
      contents: `
 import React from "react"
 import {createRoot} from 'react-dom/client'
 import {AppProvider,useApp} from './src/AppState'
 import {PreferencesGate} from './src/PreferencesGate'
 import {Pickup} from './src/Pickup'
 const store={id:1,name:'Upanga Artisan Cafe'}
 const product={id:1,public_id:'demo',name:'Double Cheese Smash Burger',store_id:1,price:'9500',options:[]}
 function Test(){
 const {ready,user}=useApp()
 return !ready||!user?null:<PreferencesGate><Pickup initialReservation={window.booking} initialTable={window.table} lines={[{store,product,quantity:1,selected_options:{}}]} onDone={code=>window.received=code}/></PreferencesGate>
 }
 createRoot(document.getElementById("root")).render(<AppProvider><Test/></AppProvider>)
 `,
    },
  });
  const browser = await chromium.launch();
  try {
    const issues = [];
    for (const scenario of ['delivery', 'dine', 'scheduled', 'booking']) {
      const page = await browser.newPage({
        viewport: { width: 390, height: 844 },
        colorScheme: 'dark',
        locale: 'en-US',
      });
      page.setDefaultTimeout(5000);
      page.on('pageerror', (e) => issues.push(e.message.slice(0, 140)));
      page.on('console', (m) => {
        if (['warning', 'error'].includes(m.type()))
          issues.push(m.text().slice(0, 170));
      });
      const orders = [];
      await page.route('**/*', (r) => {
        const url = new URL(r.request().url());
        if (url.hostname !== '127.0.0.1') return r.abort();
        const path = url.pathname;
        if (path === '/')
          return r.fulfill({
            contentType: 'text/html',
            body: '<!doctype html><meta charset=utf-8><style>body{margin:0}#root{height:100dvh;display:flex;flex-direction:column}</style><div id="root"></div>',
          });
        if (path.endsWith('/preferences/'))
          return r.fulfill({
            json: {
              configured: true,
              foods: [],
              drinks: [],
              allergies: [],
              diet: 'any',
              other_allergy: '',
              radius_km: 5,
            },
          });
        if (path.endsWith('/me/'))
          return r.fulfill({
            json: {
              id: 3,
              role: 'CUSTOMER',
              public_id: 'demo',
              username: 'demo',
              phone_number: '0755123456',
            },
          });
        if (path.endsWith('/tables/'))
          return r.fulfill({
            json: [1, 2, 3, 4, 5, 6, 7, 8].map((id) => ({
              id,
              number: String(id),
              is_active: id !== 4,
            })),
          });
        if (path.endsWith('/reservations/2/'))
          return r.fulfill({
            json: {
              id: 2,
              store: 1,
              status: 'CONFIRMED',
              verified_at: '2026-12-15T10:00:00Z',
              linked_order: null,
              reservation_time: new Date(Date.now() + 86400000).toISOString(),
            },
          });
        if (path.endsWith('/stores/1/'))
          return r.fulfill({
            json: {
              id: 1,
              store_type: 'RESTAURANT',
              is_open: true,
              requires_table_for_dine_in: true,
              checkout_prices: [{ id: 1, price: '9500', options: [] }],
              payment_methods: [
                {
                  id: 1,
                  provider: 'Test Pay',
                  account_number: '000 000 000',
                  account_name: 'Upanga Artisan Cafe',
                  is_active: true,
                },
              ],
            },
          });
        if (path.endsWith('/orders/')) {
          const match = r
            .request()
            .postDataBuffer()
            .toString()
            .match(/name="order_payload"\r?\n\r?\n([^\r\n]+)/);
          if (match) orders.push(JSON.parse(match[1]));
          return r.fulfill({ json: { id: 'fake', code: 'TESTONLY' } });
        }
        return r.abort();
      });
      await page.goto('http://127.0.0.1:8000/');
      await page.evaluate((which) => {
        if (which === 'booking') window.booking = { storeId: 1, id: 2 };
        if (which === 'dine') window.table = { storeId: 1, id: 8 };
      }, scenario);
      await page.addScriptTag({ content: outputFiles[0].text });
      const tap = (s) => page.getByText(s, { exact: true }).first().click();
      await tap('Review order');
      if (scenario === 'delivery') {
        await tap('Delivery');
        await page.getByText('Morogoro Rd, Ubungo, Dar es Salaam').waitFor();
      } else if (scenario === 'dine') {
        await page.getByText('Table 8', { exact: true }).waitFor();
        assert.equal(await page.getByText('Table 4').count(), 0);
      } else if (scenario === 'scheduled') {
        await tap('Schedule');
        await tap('Tomorrow');
        await page.getByLabel('Requested time · EAT').fill('1730');
        await tap('Set prep time');
      } else await page.getByText(/Pay for food separately/).waitFor();
      await page.getByText('Payment details').waitFor();
      await page.waitForTimeout(340);
      if (scenario !== 'booking')
        await page.screenshot({
          path: resolve(out, 'Chapuu-' + scenario + '.png'),
        });
      assert.ok(await page.evaluate(() => document.body.scrollWidth <= 390));
      await page
        .getByLabel('Transaction ID or payment message')
        .fill('TESTONLY');
      await tap('Attach payment receipt');
      await tap('Place order');
      await page.waitForFunction(() => window.received === 'TESTONLY');
      assert.equal(orders.length, 1);
      const order = orders[0];
      if (scenario === 'delivery') {
        assert.equal(order.fulfillment_mode, 'DELIVERY');
        assert.equal(order.delivery_latitude, '-6.793310');
        assert.equal(order.customer_phone, '+255755123456');
        assert.equal(order.delivery_fee, undefined);
      } else if (scenario === 'dine') {
        assert.equal(order.fulfillment_mode, 'DINE_IN');
        assert.equal(order.table, 8);
      } else if (scenario === 'scheduled') {
        assert.equal(order.fulfillment_mode, 'TAKEAWAY');
        assert.equal(order.prep_time_option, 'CUSTOM');
        assert.equal(order.scheduled_time.slice(11, 16), '14:30');
        assert.equal(order.scheduled_start_time.slice(11, 16), '14:00');
      } else {
        assert.equal(order.fulfillment_mode, 'RESERVATION');
        assert.equal(order.reservation, 2);
      }
      console.log(scenario, 'passed');
      await page.close();
    }
    assert.deepEqual(issues, []);
  } finally {
    await browser.close();
  }
}
main().catch((error) => {
  console.error(error.message.slice(0, 620));
  process.exitCode = 1;
});
