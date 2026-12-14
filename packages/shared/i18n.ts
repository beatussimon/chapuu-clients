export const languages = {
  en: 'English',
  sw: 'Kiswahili',
  'zh-Hans': '简体中文',
} as const;
export type Locale = keyof typeof languages;
export type Preference = Locale | 'auto';
export function preference(raw: string | null): Preference {
  return raw === 'sw' || raw === 'en' || raw === 'zh-Hans' ? raw : 'auto';
}
export function resolveLocale(
  choice: Preference,
  tags: readonly string[],
): Locale {
  if (choice !== 'auto') return choice;
  for (const tag of tags) {
    const base = tag.toLowerCase().split(/[-_]/)[0];
    if (base === 'en' || base === 'sw') return base;
    if (base === 'zh') return 'zh-Hans';
  }
  return 'en';
}

const words = {
  shortHint: ['Search nearby', 'Tafuta karibu', '搜索附近'],
  ordered: ['ordered', 'ziliagizwa', '单'],
  prep: ['min prep', 'dk kuandaa', '分钟备餐'],
  soldOut: ['Sold out', 'Imeisha', '售罄'],
  addShort: ['Add', 'Ongeza', '加入'],
  inCart: ['in cart', 'kikapuni', '已加购'],
  saveItem: ['Save', 'Hifadhi', '收藏'],
  unsave: ['Unsave', 'Ondoa', '取消收藏'],
  choose: ['Choose', 'Chagua', '选择'],
  saveFailed: [
    'Could not update favorites. Try again.',
    'Imeshindikana kusasisha vipendwa. Jaribu tena.',
    '无法更新收藏，请重试。',
  ],
  noSaved: [
    'Tap a heart to save a dish or store.',
    'Gusa moyo kuhifadhi bidhaa au duka.',
    '点按爱心即可收藏商品或店铺。',
  ],
  mins: ['min', 'dk', '分钟'],
  km: ['km', 'km', '公里'],
  closed: ['Closed', 'Imefungwa', '已打烊'],
  categories: ['Categories', 'Makundi', '分类'],
  widen: ['Search within 15 km', 'Tafuta ndani ya km 15', '在 15 公里内搜索'],
  narrow: ['Return to 5 km', 'Rudi ndani ya km 5', '返回 5 公里范围'],
  openNow: ['Open now', 'Imefunguliwa', '营业中'],
  clearAll: ['Clear filters', 'Ondoa vichujio', '清除筛选'],
  loading: ['Loading…', 'Inapakia…', '加载中…'],
  results: ['Results', 'Matokeo', '搜索结果'],
  moreResults: ['Load more', 'Onyesha zaidi', '加载更多'],
  recent: ['Recent searches', 'Ulichotafuta hivi karibuni', '最近搜索'],
  clear: ['Clear', 'Futa', '清除'],
  selectAll: ['All', 'Zote', '全部'],
  locating: ['Finding your area…', 'Tunatafuta eneo lako…', '正在定位…'],
  locatingHint: [
    'We use your location to show nearby restaurants and stores.',
    'Tunatumia eneo lako kuonyesha migahawa na maduka yaliyo karibu.',
    '我们会根据您的位置显示附近的餐厅和商店。',
  ],
  nearby: ['Near you', 'Karibu nawe', '附近'],
  found: ['Location found', 'Eneo limepatikana', '定位成功'],
  gpsOff: ['Location is off', 'Huduma ya eneo imezimwa', '定位服务已关闭'],
  needLocation: [
    'Allow location access',
    'Ruhusu Chapuu kupata eneo lako',
    '请允许访问位置',
  ],
  permissionHint: [
    'Allow location while using Chapuu to see stores in your area.',
    'Ruhusu huduma ya eneo unapotumia Chapuu ili kuona maduka yaliyo karibu.',
    '请允许 Chapuu 在使用期间访问位置，以查看附近的店铺。',
  ],
  noFix: ['Location unavailable', 'Eneo halikupatikana', '无法定位'],
  fixHint: [
    'Move closer to a window or outside, then try again.',
    'Sogea karibu na dirisha au nje, kisha ujaribu tena.',
    '请移至窗边或室外，然后重试。',
  ],
  credentials: [
    'Choose a username and password',
    'Chagua jina la mtumiaji na nenosiri',
    '设置用户名和密码',
  ],
  stepOne: ['Step 1 of 2', 'Hatua ya 1 kati ya 2', '第 1 步，共 2 步'],
  stepTwo: ['Step 2 of 2', 'Hatua ya 2 kati ya 2', '第 2 步，共 2 步'],
  passHint: [
    'Use at least 8 characters.',
    'Tumia angalau herufi 8.',
    '请至少输入 8 个字符。',
  ],
  hasAccount: ['Already have an account?', 'Una akaunti tayari?', '已有账户？'],
  nameNeeded: ['Enter your name.', 'Andika jina lako.', '请输入姓名。'],
  phoneNeeded: [
    'Enter a valid phone number.',
    'Andika namba sahihi ya simu.',
    '请输入有效的电话号码。',
  ],
  emailNeeded: [
    'Enter a valid email address.',
    'Andika barua pepe sahihi.',
    '请输入有效的电子邮箱。',
  ],
  usernameNeeded: [
    'Enter your username.',
    'Andika jina la mtumiaji.',
    '请输入用户名。',
  ],
  passwordNeeded: [
    'Enter your password.',
    'Andika nenosiri lako.',
    '请输入密码。',
  ],
  checkTerms: [
    'Review and accept the terms to continue.',
    'Soma na ukubali masharti ili kuendelea.',
    '请阅读并同意条款后继续。',
  ],
  creating: ['Creating account…', 'Tunafungua akaunti…', '正在创建账户…'],

  secureAccount: [
    'Secure your account',
    'Linda akaunti yako',
    '设置账户安全信息',
  ],
  enableGps: [
    'Open location settings',
    'Fungua mipangilio ya eneo',
    '打开定位设置',
  ],
  allowGps: ['Allow location', 'Ruhusu eneo', '允许定位'],
  appSettings: [
    'Open Chapuu settings',
    'Fungua mipangilio ya Chapuu',
    '打开 Chapuu 设置',
  ],
  systemAndroid: [
    'In Settings, tap Location.',
    'Katika Mipangilio, gusa Eneo.',
    '在设置中点按“位置信息”。',
  ],
  systemIos: [
    'Open Settings → Privacy & Security.',
    'Fungua Mipangilio → Faragha na Usalama.',
    '打开“设置”→“隐私与安全性”。',
  ],
  blockedAndroid: [
    'In Chapuu settings, tap Permissions → Location.',
    'Katika mipangilio ya Chapuu, gusa Ruhusa → Eneo.',
    '在 Chapuu 设置中，点按“权限”→“位置信息”。',
  ],
  blockedIos: [
    'In Chapuu settings, tap Location.',
    'Katika mipangilio ya Chapuu, gusa Eneo.',
    '在 Chapuu 设置中，点按“位置”。',
  ],
  switchAndroid: [
    'Turn on Use location.',
    'Washa Tumia eneo.',
    '开启“使用位置信息”。',
  ],
  switchIos: [
    'Turn on Location Services.',
    'Washa Huduma za Eneo.',
    '开启“定位服务”。',
  ],
  accessAndroid: [
    'Select Allow only while using the app.',
    'Chagua Ruhusu tu unapotumia programu.',
    '选择“仅在使用该应用时允许”。',
  ],
  accessIos: [
    'Select While Using the App.',
    'Chagua Unapotumia Programu.',
    '选择“使用 App 期间”。',
  ],
  returnHere: [
    'Return to Chapuu. We’ll try again automatically.',
    'Rudi Chapuu. Tutajaribu tena kiotomatiki.',
    '返回 Chapuu 后，我们会自动重试。',
  ],
  blockedTitle: [
    'Enable location for Chapuu',
    'Washa eneo kwa Chapuu',
    '为 Chapuu 开启定位',
  ],
  settingsError: [
    'Couldn’t open Settings. Open your phone’s Settings and follow the steps above.',
    'Imeshindikana kufungua mipangilio. Fungua mipangilio ya simu yako na ufuate hatua hapo juu.',
    '无法打开设置。请打开手机设置，按照上述步骤操作。',
  ],

  language: ['Language', 'Lugha', '语言'],
  auto: ['Use device language', 'Tumia lugha ya kifaa', '使用设备语言'],
  headline: [
    'Food and groceries, all in one place.',
    'Chakula na mahitaji ya nyumbani sehemu moja.',
    '美食和日用品，一站购齐。',
  ],
  subtitle: [
    'Explore restaurants and stores near you.',
    'Gundua migahawa na maduka yaliyo karibu nawe.',
    '探索附近的餐厅和商店。',
  ],
  explore: ['Explore Chapuu', 'Gundua Chapuu', '探索 Chapuu'],
  area: ['Find my area', 'Tafuta eneo langu', '定位我的位置'],
  back: ['Back', 'Rudi', '返回'],
  close: ['Close', 'Funga', '关闭'],
  home: ['Home', 'Mwanzo', '首页'],
  search: ['Search', 'Tafuta', '搜索'],
  cart: ['Cart', 'Kikapu', '购物车'],
  orders: ['Orders', 'Maagizo', '订单'],
  you: ['You', 'Wewe', '我的'],
  profile: ['Profile', 'Wasifu', '个人资料'],
  settings: ['Settings', 'Mipangilio', '设置'],
  favorites: ['Favorites', 'Vipendwa', '收藏'],
  help: ['Help & support', 'Msaada', '帮助与支持'],
  signIn: ['Sign in', 'Ingia', '登录'],
  welcome: ['Welcome back', 'Karibu tena', '欢迎回来'],
  loginIntro: [
    'Sign in to your Chapuu account.',
    'Ingia kwenye akaunti yako ya Chapuu.',
    '登录您的 Chapuu 账户。',
  ],
  loginCart: [
    'Sign in to continue with your cart.',
    'Ingia ili kuendelea na kikapu chako.',
    '请登录以继续使用购物车。',
  ],
  loginFav: [
    'Sign in to see your favorite places.',
    'Ingia kuona maeneo unayopenda.',
    '登录以查看收藏的店铺。',
  ],
  signingIn: ['Signing in…', 'Inaingia…', '正在登录…'],
  signOut: ['Sign out', 'Ondoka', '退出登录'],
  newUser: ['New to Chapuu?', 'Mgeni Chapuu?', '初次使用 Chapuu？'],
  create: ['Create an account', 'Fungua akaunti', '创建账户'],
  username: ['Username', 'Jina la mtumiaji', '用户名'],
  password: ['Password', 'Nenosiri', '密码'],
  show: ['Show password', 'Onyesha nenosiri', '显示密码'],
  hide: ['Hide password', 'Ficha nenosiri', '隐藏密码'],
  first: ['First name', 'Jina la kwanza', '名字'],
  last: ['Last name', 'Jina la mwisho', '姓氏'],
  email: ['Email address', 'Barua pepe', '电子邮箱'],
  phone: ['Phone number', 'Namba ya simu', '手机号码'],
  next: ['Continue', 'Endelea', '继续'],
  accept: [
    'I accept the Terms and Conditions and Liability Policy.',
    'Ninakubali sheria na masharti pamoja na sera ya uwajibikaji.',
    '我同意条款和条件及责任政策。',
  ],
  terms: ['Read the terms', 'Soma masharti', '阅读条款'],
  required: [
    'Check the highlighted details.',
    'Hakiki taarifa zilizoonyeshwa.',
    '请检查标出的信息。',
  ],
  registered: [
    'Account created. Sign in to continue.',
    'Akaunti imefunguliwa. Ingia ili kuendelea.',
    '账户已创建，请登录。',
  ],
  wrong: [
    'Check your username and password and try again.',
    'Hakiki jina la mtumiaji na nenosiri, kisha ujaribu tena.',
    '请检查用户名和密码并重试。',
  ],
  work: [
    'Shopping requires a customer account.',
    'Unahitaji akaunti ya mteja ili kununua.',
    '购物需要使用顾客账户。',
  ],
  switch: ['Switch account', 'Badili akaunti', '切换账户'],
  dashboard: ['Open dashboard', 'Fungua dashibodi', '打开管理面板'],
  forgot: ['Forgot password?', 'Umesahau nenosiri?', '忘记密码？'],
  recovery: [
    'Contact support to verify your account. Never share your password, PIN or payment proof. Review the message before sending.',
    'Wasiliana na huduma kwa wateja kuthibitisha akaunti. Usitume nenosiri, PIN au risiti. Kagua ujumbe kabla ya kutuma.',
    '请联系支持人员验证账户。请勿提供密码、验证码或付款凭证。发送前请检查信息。',
  ],
  draft: [
    'I need help accessing my Chapuu account.',
    'Nahitaji msaada kuingia kwenye akaunti yangu ya Chapuu.',
    '我需要帮助登录 Chapuu 账户。',
  ],
  emailHelp: ['Open email draft', 'Andaa barua pepe', '打开邮件草稿'],
  offline: [
    'Could not connect. Check your connection and try again.',
    'Imeshindwa kuunganisha. Hakiki mtandao na ujaribu tena.',
    '无法连接。请检查网络后重试。',
  ],
  retry: ['Try again', 'Jaribu tena', '重试'],
  quick: ['Quick Bites', 'Vitafunwa', '快捷小吃'],
  popular: ['Popular Dishes', 'Vyakula maarufu', '热门菜品'],
  trending: ['Trending now', 'Vinavyopendwa sasa', '时下热门'],
  rated: ['Highly rated', 'Yenye alama za juu', '高分推荐'],
  stores: ['Stores', 'Maduka', '商店'],
  restaurants: ['Restaurants', 'Migahawa', '餐厅'],
  searchHint: [
    'Search food, stores and more',
    'Tafuta chakula na maduka',
    '搜索美食和店铺',
  ],
  noResults: [
    'Nothing found here yet.',
    'Hakuna matokeo kwa sasa.',
    '暂无结果。',
  ],
  empty: ['Your cart is empty', 'Kikapu chako ni kitupu', '购物车为空'],
  orderEmpty: ['No orders yet', 'Bado huna maagizo', '暂无订单'],
  remove: ['Remove', 'Ondoa', '移除'],
  add: ['Add to cart', 'Ongeza kwenye kikapu', '加入购物车'],
  unavailable: ['Unavailable', 'Haipatikani', '暂不可用'],
  view: ['Show all', 'Onyesha zote', '查看全部'],
  test: ['Local test', 'Jaribio la ndani', '本地测试'],
  history: ['Past orders', 'Maagizo ya zamani', '历史订单'],
  active: ['Active orders', 'Maagizo yanayoendelea', '进行中的订单'],
  storage: [
    'Could not save your cart on this device.',
    'Kikapu hakikuhifadhiwa kwenye kifaa hiki.',
    '无法在此设备上保存购物车。',
  ],
  subtotal: ['Item subtotal', 'Jumla ya bidhaa', '商品小计'],
  stock: [
    'Check available stock and options.',
    'Hakiki bidhaa zilizopo na chaguo.',
    '请检查库存和选项。',
  ],
  more: ['More', 'Zaidi', '更多'],
} as const satisfies Record<string, readonly [string, string, string]>;
export type MessageKey = keyof typeof words;
export const translate = (locale: Locale, key: MessageKey) =>
  words[key][locale === 'en' ? 0 : locale === 'sw' ? 1 : 2];
export const messageKeys = Object.keys(words) as MessageKey[];
