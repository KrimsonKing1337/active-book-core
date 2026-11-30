import type { RefObject } from 'react';

import { useLayoutEffect } from 'react';

export const useFrameColors = (shadowRef: RefObject<HTMLDivElement | null>, colors: readonly string[]) => {
  useLayoutEffect(() => {
    const element = shadowRef.current;

    if (!element) {
      return;
    }

    const updateColor = (event: AnimationEvent) => {
      for (const animationCur of element.getAnimations()) {
        const animationIsCss = animationCur instanceof CSSAnimation;

        if (!animationIsCss) {
          continue;
        }

        const nameIsTheSame = animationCur.animationName === event.animationName;

        if (!nameIsTheSame) {
          continue;
        }

        const iteration = animationCur.effect?.getComputedTiming().currentIteration ?? 0;
        const colorIndex = iteration % colors.length;

        element.style.setProperty('--frame-shadow-color', colors[colorIndex]);
      }
    };

    element.addEventListener('animationiteration', updateColor);

    return () => {
      element.removeEventListener('animationiteration', updateColor);
      element.style.removeProperty('--frame-shadow-color');
    };
  }, [shadowRef, colors]);
};
