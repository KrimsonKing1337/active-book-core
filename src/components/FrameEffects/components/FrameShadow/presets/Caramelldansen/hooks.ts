import type { RefObject } from 'react';

import { useFrameColors } from '../useFrameColors';

const colors = [
  '#FF0000',
  '#FF7F00',
  '#FFFF00',
  '#00FF00',
  '#0000FF',
  '#4B0082',
  '#9400D3',
];

export const useColorCarameldansen = (shadowRef: RefObject<HTMLDivElement | null>) => {
  useFrameColors(shadowRef, colors);
};
