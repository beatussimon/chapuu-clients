// Test harness only. Expo native builds do not import these browser adapters.
const { build } = require('esbuild');
const { chromium } = require('playwright');
const { resolve } = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const out = process.argv[2];
if (!out) throw Error('Specify the output directory');
const adapters = {
  'expo-print':
    'export const printAsync=async ({html})=>{window.printPreview=html}',
  'expo-clipboard':
    'export const setStringAsync=async text=>{window.copied=text;return true}',
  'expo-haptics':
    'export const ImpactFeedbackStyle={Light:"light"},impactAsync=async()=>{}',
  'expo-notifications': `export const setNotificationChannelAsync=async()=>{},AndroidImportance={DEFAULT:3},setNotificationHandler=()=>{},getPermissionsAsync=async()=>({granted:true}),requestPermissionsAsync=getPermissionsAsync,addNotificationResponseReceivedListener=()=>({remove(){}}),scheduleNotificationAsync=async()=>''`,
  'expo-camera': `import React from 'react';import {View} from 'react-native'; export const useCameraPermissions=()=>[{granted:true},async()=>({granted:true}),async()=>({granted:true})]; export function CameraView({onBarcodeScanned,style}){React.useEffect(()=>{window.scan=data=>onBarcodeScanned?.({data});return ()=>{delete window.scan}},[onBarcodeScanned]);return <View style={style}/>}`,
  'expo-crypto': 'export const randomUUID=()=>crypto.randomUUID()',
  'expo-image-picker':
    'export const launchImageLibraryAsync=async()=>({canceled:false,assets:[{uri:"fixture",width:1000,height:1200}]})',
  'expo-image-manipulator':
    'export const SaveFormat={JPEG:"jpeg"};export const manipulateAsync=async()=>({uri:"data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=="})',
  'expo-file-system': 'export class File{size=150000;delete(){}}',
  'react-native-svg':
    'export default "svg"; export const Defs="defs", Mask="mask", G="g", Path="path", Circle="circle", Ellipse="ellipse"',
  'expo-router': `import React from 'react'
  export const Nav=React.createContext(null)
  export const useIsFocused=()=>React.useContext(Nav).onHome
  export const useRouter=()=>React.useContext(Nav)
  export const useLocalSearchParams=()=>({intro:'1'})`,
  'expo-localization':
    'export const getLocales=()=>navigator.languages.map(languageTag=>({languageTag}))',
  'expo-secure-store': `export const WHEN_UNLOCKED_THIS_DEVICE_ONLY=1; const data=new Map([['preferences.guest.v1',JSON.stringify({foods:[],drinks:[],allergies:[],diet:"any",radius_km:5,other_allergy:"",configured:true})]])
 export const getItemAsync=async k=>data.get(k)??null
 export const setItemAsync=async (k,v)=>data.set(k,v)
 export const deleteItemAsync=async k=>data.delete(k)`,
  'expo-sqlite/kv-store':
    'const db=new Map();export default {getItem:async k=>db.get(k)??null,setItemSync:(k,v)=>db.set(k,v)}',
  'expo-location': `
 export const getForegroundPermissionsAsync=async()=>({granted:!!window.permission,canAskAgain:!window.blocked})
 export const requestForegroundPermissionsAsync=getForegroundPermissionsAsync
 export const hasServicesEnabledAsync=async()=>window.services!==false
 export const getCurrentPositionAsync=async()=>{await new Promise(r=>setTimeout(r,850));if(window.failGPS)throw Error();return {coords:{latitude:-6.79,longitude:39.21,accuracy:45}}}
 export const reverseGeocodeAsync=async()=>[{district:'Ubungo'}]; export const Accuracy={Balanced:3}
 `,
  'expo-image': `import React from 'react';import {Image as NativeImage} from 'react-native'
 export function Image({source,contentFit,tintColor,style,onError}){
 return <NativeImage onError={onError} source={typeof source==='string'?{uri:source}:source} resizeMode={contentFit||'cover'} style={[style,tintColor?{tintColor}:null]}/>}
 `,
  'react-native-safe-area-context':
    'export {View as SafeAreaView} from "react-native"',
  'react-native-reanimated':
    'import {View} from "react-native";export default {View};export const FadeInUp={delay(){return this},duration(){}};export const FadeIn=FadeInUp;export const useReducedMotion=()=>navigator.language!=="en-US"',
};
(async () => {
  const { outputFiles } = await build({
    write: false,
    bundle: true,
    platform: 'browser',
    jsx: 'automatic',
    alias: {
      'react-native': 'react-native-web',
      'lucide-react-native': 'lucide-react',
    },
    loader: { '.jpg': 'dataurl', '.png': 'dataurl' },
    define: {
      global: 'globalThis',
      'process.env.NODE_ENV': '"production"',
      'process.env.EXPO_PUBLIC_LOCAL_WEB': 'undefined',
      'process.env.EXPO_PUBLIC_LOCAL_BACKEND': 'undefined',
    },
    plugins: [
      {
        name: 'mock-native',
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
   import React from "react";import {createRoot} from 'react-dom/client'
   import {AppProvider} from './src/AppState'
   import {Linking,AppState} from 'react-native'
   Linking.openSettings=async()=>{if(window.failLaunch)throw Error('No Settings shortcut');window.opened='app'}
   Linking.sendIntent=async value=>{window.opened=value}
   AppState.addEventListener=(event,fn)=>{const handler=()=>fn('active'); window.addEventListener('returned',handler);return {remove(){window.removeEventListener('returned',handler)}}}
   import {Nav} from 'expo-router'
   import Start from './app/index';import Login from './app/sign-in';import Area from './app/area'
   function Preview(){
    const [route,show]=React.useState('/')
    const nav={onHome:route==='/',push:show,canGoBack:()=>route!=='/',back:()=>show('/'),replace:show}
    return <Nav.Provider value={nav}><AppProvider><div style={{display:route==='/'?'flex':'none',flex:1,minHeight:0,flexDirection:'column'}}><Start/></div>{route==='/sign-in'?<Login/>:route.startsWith('/area')?<Area/>:null}</AppProvider></Nav.Provider>
   }
   createRoot(document.getElementById("root")).render(<Preview/>)
  `,
    },
  });
  const browser = await chromium.launch();
  if (process.argv.includes('--home')) {
    try {
      await require('./homePreview.cjs')({
        browser,
        bundle: outputFiles[0].text,
        out,
      });
    } finally {
      await browser.close();
    }
    return;
  }
  const errors = [];
  try {
    for (const [locale, theme, width, height] of [
      ['en-US', 'dark', 390, 844],
      ['sw-TZ', 'light', 360, 740],
      ['zh-CN', 'dark', 360, 740],
      ['en-GB', 'light', 320, 568],
    ]) {
      const page = await browser.newPage({
        viewport: { width, height },
        colorScheme: theme,
        locale,
        deviceScaleFactor: 1,
      });
      page.setDefaultTimeout(4100);
      page.on('pageerror', (e) => {
        errors.push(e.message);
        console.log(e.message.slice(0, 220));
      });
      page.on('console', (m) => {
        if (['warning', 'error'].includes(m.type()))
          errors.push(m.text().slice(0, 160));
      });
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
      await page.route('**/*', (r) => {
        const u = new URL(r.request().url());
        if (u.pathname === '/')
          return r.fulfill({
            contentType: 'text/html',
            body: '<!doctype html><meta charset=utf-8><style>body{margin:0}#root{height:100dvh;display:flex;flex-direction:column}</style><div id="root"></div>',
          });
        if (u.hostname !== '127.0.0.1') return r.abort();
        const path = u.pathname;
        if (path.endsWith('/system-support/'))
          return r.fulfill({ json: { support_email: 'support@example.test' } });
        if (path.includes('/reviews/'))
          return r.fulfill({ json: { count: 0, results: [], next: null } });
        const json = path.includes('token/')
          ? { access: 'test', refresh: 'test' }
          : path.includes('/preferences/')
            ? {
                foods: [],
                drinks: [],
                allergies: [],
                diet: 'any',
                radius_km: 5,
                other_allergy: '',
                configured: true,
              }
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
                : { quick_bites: [item] };
        return r.fulfill({ json });
      });
      await page.goto('http://127.0.0.1:8000/');
      await page.addScriptTag({ content: outputFiles[0].text });
      async function capture(name, delay = 460) {
        await page.waitForTimeout(delay);
        const dims = await page.evaluate(() => [
          document.body.scrollWidth,
          document.body.scrollHeight,
        ]);
        console.log(name, dims);
        await page.screenshot({
          path: resolve(out, 'Chapuu-preview-' + name + '.png'),
        });
        assert.ok(dims[0] <= width);
      }
      const tap = async (s) =>
        page.getByText(s, { exact: true }).first().click();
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
      await capture('welcome-' + locale);
      const bag = page.locator('svg[viewBox="0 0 400 340"]').nth(2);
      const transform = () =>
        bag.evaluate((el) => getComputedStyle(el.parentElement).transform);
      const initial = await transform();
      await page.waitForTimeout(370);
      assert.equal(
        initial !== (await transform()),
        locale === 'en-US',
        'bag follows motion preference',
      );
      if (locale === 'en-GB') {
        await tap('Sign in');
        await capture('login-small');
        await page
          .getByRole('button', { name: 'Sign in', exact: true })
          .click();
        await page.getByText('Enter your username.').waitFor();
        await page.getByLabel('Username', { exact: true }).fill('demo');
        await page
          .getByLabel('Password', { exact: true })
          .fill('password-for-tests');
        await page.evaluate(() => {
          window.blocked = true;
          window.failLaunch = true;
        });
        await page
          .getByRole('button', { name: 'Sign in', exact: true })
          .click();
        await page.getByText('Enable location for Chapuu').waitFor();
        await capture('small-blocked');
        const retryBox = await page
          .getByRole('button', { name: 'Try again' })
          .boundingBox();
        assert.ok(
          retryBox && retryBox.y + retryBox.height <= height,
          'recovery actions should fit a compact phone',
        );
        await tap('Open Chapuu settings');
        await page.getByText(/open Settings\. Open your phone/).waitFor();
        await page.evaluate(() => {
          window.permission = true;
          window.dispatchEvent(new Event('returned'));
        });
        await page.getByText('Fresh mangoes').first().waitFor();
        await page.close();
        continue;
      }
      if (locale !== 'en-US') {
        await tap(locale === 'sw-TZ' ? 'Ingia' : '\u767b\u5f55');
        await capture('login-' + locale);
        await page.close();
        continue;
      }
      const visible = (text) =>
        page.getByText(text, { exact: true }).first().waitFor();
      const noBypass = async () =>
        assert.equal(
          (await page.locator('input:visible').count()) +
            (await page
              .getByText(/skip|Fresh mangoes|search for an area/i)
              .count()),
          0,
        );
      await tap('Explore Chapuu');
      await visible('Allow location access');
      await noBypass();
      await capture('denied');
      await page.evaluate(() => {
        window.blocked = true;
      });
      await tap('Allow location');
      await visible('Enable location for Chapuu');
      await page.getByRole('button', { name: 'Back', exact: true }).click();
      await visible('Explore Chapuu');
      await page.evaluate(() => {
        window.blocked = true;
      });
      await tap('Explore Chapuu');
      await visible('Enable location for Chapuu');
      await noBypass();
      await capture('blocked');
      await tap('Open Chapuu settings');
      assert.equal(await page.evaluate(() => window.opened), 'app');
      await page.evaluate(() => {
        window.permission = true;
        window.services = false;
        window.dispatchEvent(new Event('returned'));
      });
      await visible('Location is off');
      await noBypass();
      await capture('disabled');
      await tap('Open location settings');
      assert.equal(
        await page.evaluate(() => window.opened),
        'android.settings.LOCATION_SOURCE_SETTINGS',
      );
      await page.evaluate(() => {
        window.services = true;
        window.failGPS = true;
        window.dispatchEvent(new Event('returned'));
      });
      await visible('Location unavailable');
      await noBypass();
      await capture('signal');
      await page.evaluate(() => {
        window.failGPS = false;
      });
      await tap('Try again');
      await capture('locating', 320);
      await visible('Location found');
      await capture('found', 75);
      await tap('Fresh mangoes');
      await page.getByText('Sign in to continue with your cart.').waitFor();
      await capture('item');
      await tap('Sign in to continue with your cart.');
      await capture('login');
      await tap('Forgot password?');
      await page.getByText(/support@example.test/).waitFor();
      await capture('recovery');
      await page.getByRole('button', { name: 'Back', exact: true }).click();
      await tap('Create an account');
      await capture('registration');
      await page.getByLabel('First name', { exact: true }).fill('Demo');
      await page.getByLabel('Last name', { exact: true }).fill('User');
      await page
        .getByLabel('Email address', { exact: true })
        .fill('demo@example.test');
      await page.getByLabel('Phone number', { exact: true }).fill('0700000000');
      await tap('Continue');
      await capture('account');
      await page.getByLabel('Username', { exact: true }).fill('demo');
      await page.getByLabel('Password', { exact: true }).fill('testaccount');
      await tap('Read the terms');
      await tap('Continue');
      await page.getByRole('checkbox').click();
      await page.getByRole('button', { name: 'Create an account' }).click();
      await tap('Add to cart');
      await page.getByText('Item subtotal \u00b7 TSh 3,500').waitFor();
      await capture('cart');
      await page.getByRole('button', { name: 'Add to cart' }).click();
      await page.getByText('Item subtotal \u00b7 TSh 7,000').waitFor();
      await capture('quantity');
      await page.close();
    }
    console.log('errors', errors);
    assert.equal(errors.length, 0);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message.slice(0, 750));
  process.exitCode = 1;
});
