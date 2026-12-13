// Shared by the web and native headers. Positions are in a 100 x 16 strip.
export const trimPositions = [
  [6, 2], [20, 4], [35, 5], [50, 5.5], [65, 5], [80, 4], [94, 2],
] as const;

const palettes = {
  christmas: ['#f44352', '#ffb721', '#09ac7c'],
  new_year: ['#ad7bfa', '#ffbf32', '#ff7155'],
  valentine: ['#f44271', '#ff93b1', '#d62659'],
  ramadan: ['#edac27', '#b28afa', '#8070e8'],
  eid: ['#11b890', '#f6b938', '#149eac'],
  easter: ['#b394f9', '#ffbd47', '#f288b0'],
  spring: ['#ff86ac', '#ffb934', '#53bb7c'],
  summer: ['#ffb629', '#ff7942', '#12bcb9'],
  autumn: ['#eb732e', '#f6ad2d', '#cf4940'],
  winter: ['#55bdec', '#8ddcfb', '#6c91f6'],
} as const;

export type Season = keyof typeof palettes;

export function seasonPalette(season?: string) {
  return season && Object.prototype.hasOwnProperty.call(palettes, season) ? palettes[season as Season] : undefined;
}
