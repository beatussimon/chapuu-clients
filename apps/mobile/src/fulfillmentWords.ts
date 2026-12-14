import { useApp } from './AppState';
export const fulfillmentWords = {
  method: [
    'How would you like your order?',
    'Ungependa kupokea agizo vipi?',
    '\u5982\u4f55\u53d6\u9910\uff1f',
  ],
  pickup: ['Pickup', 'Chukua dukani', '\u5230\u5e97\u81ea\u53d6'],
  takeaway: ['Takeaway', 'Pakia', '\u6253\u5305'],
  dine: ['Dine in', 'Kula hapa', '\u5802\u98df'],
  delivery: ['Delivery', 'Letewe', '\u914d\u9001'],
  reserved: ['Preorder', 'Agiza mapema', '\u9884\u8ba2\u9910\u98df'],
  table: ['Table', 'Meza', '\u9910\u684c'],
  choose: ['Choose your table', 'Chagua meza yako', '\u9009\u62e9\u9910\u684c'],
  skipTable: ['No table', 'Bila meza', '\u4e0d\u9009\u9910\u684c'],
  tableError: [
    'This table is unavailable. Choose another.',
    'Meza hii haipatikani. Chagua nyingine.',
    '\u6b64\u9910\u684c\u4e0d\u53ef\u7528\uff0c\u8bf7\u9009\u62e9\u5176\u4ed6\u9910\u684c\u3002',
  ],
  noTables: [
    'No active tables at this restaurant.',
    'Hakuna meza zinazopatikana hapa.',
    '\u672c\u5e97\u6682\u65e0\u53ef\u7528\u9910\u684c\u3002',
  ],
  reserveFee: [
    'Pay for food separately. Your deposit applies at the table.',
    'Lipia chakula kando. Amana yako itahesabiwa mezani.',
    '\u9910\u8d39\u5355\u72ec\u652f\u4ed8\uff0c\u8ba2\u91d1\u5c06\u5728\u5230\u5e97\u65f6\u62b5\u6263\u3002',
  ],
  bookingError: [
    'This reservation cannot accept a preorder.',
    'Huwezi kuagiza chakula kwa nafasi hii.',
    '\u6b64\u9884\u8ba2\u76ee\u524d\u65e0\u6cd5\u63d0\u524d\u70b9\u9910\u3002',
  ],
  now: ['As soon as possible', 'Haraka iwezekanavyo', '\u5c3d\u5feb'],
  later: ['Schedule', 'Panga muda', '\u9884\u7ea6\u65f6\u95f4'],
  today: ['Today', 'Leo', '\u4eca\u5929'],
  tomorrow: ['Tomorrow', 'Kesho', '\u660e\u5929'],
  time: [
    'Requested time \u00b7 EAT',
    'Muda unaotaka \u00b7 EAT',
    '\u671f\u671b\u65f6\u95f4 \u00b7 \u4e1c\u975e\u65f6\u95f4',
  ],
  auto: ['Automatic prep', 'Maandalizi otomatiki', '\u81ea\u52a8\u5907\u9910'],
  custom: [
    'Set prep time',
    'Panga maandalizi',
    '\u81ea\u5b9a\u4e49\u5907\u9910',
  ],
  lead: [
    'Start prep this many minutes earlier',
    'Anza kupika dakika hizi mapema',
    '\u63d0\u524d\u591a\u5c11\u5206\u949f\u5f00\u59cb\u5907\u9910',
  ],
  badTime: [
    'Choose a future time in 24-hour format.',
    'Chagua muda ujao kwa mfumo wa saa 24.',
    '\u8bf7\u9009\u62e9\u672a\u6765\u7684\u65f6\u95f4\uff0c\u4f7f\u7528 24 \u5c0f\u65f6\u5236\u3002',
  ],
  badPrep: [
    'Preparation must start after now and before your requested time.',
    'Maandalizi yaanze baada ya sasa na kabla ya muda uliochagua.',
    '\u5907\u9910\u65f6\u95f4\u9700\u665a\u4e8e\u73b0\u5728\uff0c\u65e9\u4e8e\u9884\u7ea6\u65f6\u95f4\u3002',
  ],
  drop: [
    'Deliver to my current location',
    'Leta nilipo sasa',
    '\u914d\u9001\u5230\u6211\u7684\u5f53\u524d\u4f4d\u7f6e',
  ],
  locating: [
    'Finding your precise location\u2026',
    'Tunatafuta eneo lako halisi\u2026',
    '\u6b63\u5728\u83b7\u53d6\u7cbe\u786e\u4f4d\u7f6e\u2026',
  ],
  weak: [
    'Couldn\u2019t get an accurate position. Enable precise location and try again.',
    'Tumeshindwa kupata eneo sahihi. Washa eneo sahihi na ujaribu tena.',
    '\u65e0\u6cd5\u7cbe\u786e\u5b9a\u4f4d\uff0c\u8bf7\u5f00\u542f\u7cbe\u786e\u4f4d\u7f6e\u540e\u91cd\u8bd5\u3002',
  ],
  update: ['Refresh location', 'Sasisha eneo', '\u5237\u65b0\u4f4d\u7f6e'],
  address: [
    'Building, floor or landmark (optional)',
    'Jengo, ghorofa au alama (si lazima)',
    '\u697c\u680b\u3001\u697c\u5c42\u6216\u5730\u6807\uff08\u53ef\u9009\uff09',
  ],
  fee: [
    'The store confirms the delivery fee separately. It\u2019s excluded from this payment.',
    'Duka litathibitisha ada ya usafirishaji kando. Haijajumuishwa kwenye malipo haya.',
    '\u5546\u5bb6\u5c06\u53e6\u884c\u786e\u8ba4\u914d\u9001\u8d39\uff0c\u672c\u6b21\u4ed8\u6b3e\u4e0d\u542b\u914d\u9001\u8d39\u3002',
  ],
  phoneHint: [
    'Enter 9 digits after +255.',
    'Weka tarakimu 9 baada ya +255.',
    '\u8bf7\u5728 +255 \u540e\u8f93\u5165 9 \u4f4d\u53f7\u7801\u3002',
  ],
  paymentWait: [
    'Complete the order details before paying.',
    'Kamilisha maelezo ya agizo kabla ya kulipa.',
    '\u8bf7\u5148\u586b\u5199\u8ba2\u5355\u4fe1\u606f\u518d\u4ed8\u6b3e\u3002',
  ],
  total: ['Pay now', 'Lipa sasa', '\u672c\u6b21\u5e94\u4ed8'],
  changed: [
    'Review the order details and try again.',
    'Kagua maelezo ya agizo na ujaribu tena.',
    '\u8bf7\u6838\u5bf9\u8ba2\u5355\u4fe1\u606f\u540e\u91cd\u8bd5\u3002',
  ],
} as const;
export function useFulfillmentText() {
  const { locale } = useApp();
  return (key: keyof typeof fulfillmentWords) =>
    fulfillmentWords[key][locale === 'sw' ? 1 : locale === 'zh-Hans' ? 2 : 0];
}
