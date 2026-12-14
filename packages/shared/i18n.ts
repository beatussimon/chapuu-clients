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
  areaTitle: [
    'Where would you like to order?',
    'Ungependa kuagiza wapi?',
    '您想在哪里下单？',
  ],
  location: ['Use my location', 'Tumia eneo langu', '使用我的位置'],
  searchArea: ['Search for an area', 'Tafuta eneo', '搜索地区'],
  locationFailed: [
    'Choose an area manually or skip for now.',
    'Chagua eneo mwenyewe au ruka kwa sasa.',
    '请手动选择地区或暂时跳过。',
  ],
  skip: ['Skip for now', 'Ruka kwa sasa', '暂时跳过'],
  area: ['Set area', 'Chagua eneo', '选择地区'],
  all: ['All areas', 'Maeneo yote', '所有地区'],
  confirm: ['Confirm area', 'Thibitisha eneo', '确认地区'],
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
