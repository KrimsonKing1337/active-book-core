import type { RefObject } from 'react';

import { useFrameColors } from '../useFrameColors';

const colors = ['red', 'blue'];

export const useColorPolice = (shadowRef: RefObject<HTMLDivElement | null>) => {
  useFrameColors(shadowRef, colors);
};
