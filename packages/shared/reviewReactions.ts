// Shared artwork for both renderers. Each face belongs to the same score on web and mobile.
export const ratings = [
  { score: 1, label: 'Dissatisfied' },
  { score: 2, label: 'Fair' },
  { score: 3, label: 'Just okay' },
  { score: 4, label: 'Very good' },
  { score: 5, label: 'Perfect' },
] as const;
export const starEye =
  'M0-6 1.7-2 6-1.6 2.8 1.1 3.7 5 0 3 -3.7 5 -2.8 1.1 -6-1.6 -1.7-2Z';
export const mouths = [
  'M8 22Q16 12 24 22',
  'M9 21Q16 17 23 21',
  'M10 21H22',
  'M8 19Q16 28 24 19',
  'M7 18H25C23 29 9 29 7 18Z',
];
export const ratingPopMs = 240;
