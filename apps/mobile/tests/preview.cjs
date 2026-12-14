// Test harness only. Expo native builds do not import these browser adapters.
const { build } = require('esbuild');
const { chromium } = require('playwright');
const { resolve } = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const out = process.argv[2];
if (!out) throw Error('Specify the output directory');
const adapters = {
  'expo-router': `import React from 'react'
  export const Nav=React.createContext(null)
  export const useRouter=()=>React.useContext(Nav)
  export const useLocalSearchParams=()=>({intro:'1'})`,
  'expo-localization':
    'export const getLocales=()=>navigator.languages.map(languageTag=>({languageTag}))',
  'expo-secure-store': `export const WHEN_UNLOCKED_THIS_DEVICE_ONLY=1; const data=new Map()
 export const getItemAsync=async k=>data.get(k)??null
 export const setItemAsync=async (k,v)=>data.set(k,v)
 export const deleteItemAsync=async k=>data.delete(k)`,
  'expo-sqlite/kv-store':
    'const db=new Map();export default {getItem:async k=>db.get(k)??null,setItemSync:(k,v)=>db.set(k,v)}',
  'expo-location':
    'export const requestForegroundPermissionsAsync=async()=>({granted:false});export const getCurrentPositionAsync=async()=>null;export const Accuracy={Balanced:3}',
  'expo-image': `import React from 'react';import {Image as NativeImage} from 'react-native'
 export function Image({source,contentFit,tintColor,style}){
 return <NativeImage source={typeof source==='string'?{uri:source}:source} resizeMode={contentFit||'cover'} style={[style,tintColor?{tintColor}:null]}/>}
 `,
  'react-native-safe-area-context':
    'export {View as SafeAreaView} from "react-native"',
  'react-native-reanimated':
    'import {View} from "react-native";export default {View};export const FadeInUp={duration(){}};export const useReducedMotion=()=>true',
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
   import {Nav} from 'expo-router'
   import Start from './app/index';import Login from './app/sign-in';import Area from './app/area'
   function Preview(){
    const [route,show]=React.useState('/')
    const nav={push:show,canGoBack:()=>route!=='/',back:()=>show('/'),replace:show}
    return <Nav.Provider value={nav}><AppProvider><div style={{display:route==='/'?'flex':'none',flex:1,flexDirection:'column'}}><Start/></div>{route==='/sign-in'?<Login/>:route.startsWith('/area')?<Area/>:null}</AppProvider></Nav.Provider>
   }
   createRoot(document.getElementById("root")).render(<Preview/>)
  `,
    },
  });
  const browser = await chromium.launch();
  const errors = [];
  try {
    for (const [locale, theme, width, height] of [
      ['en-US', 'dark', 390, 844],
      ['sw-TZ', 'light', 360, 740],
      ['zh-CN', 'dark', 360, 740],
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
        if (m.type() === 'error') errors.push(m.text().slice(0, 160));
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
              : { quick_bites: [item] };
        return r.fulfill({ json });
      });
      await page.goto('http://127.0.0.1:8000/');
      await page.addScriptTag({ content: outputFiles[0].text });
      async function capture(name) {
        await page.waitForTimeout(460);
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
              ? '探索 Chapuu'
              : 'Explore Chapuu',
          { exact: true },
        )
        .first()
        .waitFor();
      await capture('welcome-' + locale);
      if (locale !== 'en-US') {
        await page.close();
        continue;
      }
      await tap('Explore Chapuu');
      await capture('area');
      await tap('Use my location');
      await page
        .getByText('Choose an area manually or skip for now.')
        .waitFor();
      await tap('Ubungo');
      await tap('Confirm area · Ubungo');
      await tap('Fresh mangoes');
      await page.getByText('Sign in to continue with your cart.').waitFor();
      await capture('item');
      await tap('Sign in to continue with your cart.');
      await capture('login');
      await tap('Create an account');
      await capture('registration');
      await page.getByLabel('First name', { exact: true }).fill('Demo');
      await page.getByLabel('Last name', { exact: true }).fill('User');
      await page
        .getByLabel('Email address', { exact: true })
        .fill('demo@example.test');
      await page.getByLabel('Phone number', { exact: true }).fill('0700000000');
      await tap('Continue');
      await page.getByLabel('Username', { exact: true }).fill('demo');
      await page.getByLabel('Password', { exact: true }).fill('testaccount');
      await tap('Read the terms');
      await tap('Continue');
      await page.getByRole('checkbox').click();
      await page.getByRole('button', { name: 'Create an account' }).click();
      await tap('Add to cart');
      await page.getByText('Item subtotal · TSh 3,500').waitFor();
      await capture('cart');
      await page.getByRole('button', { name: 'Add to cart' }).click();
      await page.getByText('Item subtotal · TSh 7,000').waitFor();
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
