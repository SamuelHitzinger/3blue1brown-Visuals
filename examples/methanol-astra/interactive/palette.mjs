import { THREE_BLUE_ONE_BROWN_PALETTE } from '../../../output/methanol-interactive/vendor/shared/animlib/dist/core.js';

// Exact original film RGB values, expressed through the updated native token API.
export const filmColorSlots = {
  '#080D18': 'BLACK', '#F0F2F8': 'WHITE', '#8D97AA': 'GREY',
  '#58C4DD': 'BLUE', '#FC6255': 'RED', '#FFAC66': 'ORANGE',
  '#333C50': 'GREY_D', '#09101A': 'GREY_E', '#A7B0C1': 'GREY_B',
};
export const palette = {
  colors: { ...THREE_BLUE_ONE_BROWN_PALETTE.colors,
    ...Object.fromEntries(Object.entries(filmColorSlots).map(([rgb, slot]) => [slot, rgb])) },
  background: 'BLACK', foreground: 'WHITE',
};
