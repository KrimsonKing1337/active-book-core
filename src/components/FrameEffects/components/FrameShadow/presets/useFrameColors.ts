import type { RefObject } from 'react';

import { useLayoutEffect } from 'react';

export const useFrameColors = (shadowRef: RefObject<HTMLDivElement | null>, colors: readonly string[]) => {
  useLayoutEffect(() => {
    const element = shadowRef.current;

    if (!element) {
      return;
    }

    const updateColor = (event: AnimationEvent) => {
      for (const animation of element.getAnimations()) {
        if (!(animation instanceof CSSAnimation) || animation.animationName !== event.animationName) {
          continue;
        }

        const iteration = animation.effect?.getComputedTiming().currentIteration ?? 0;

        element.style.setProperty('--frame-shadow-color', colors[iteration % colors.length]);
      }
    };

    element.addEventListener('animationiteration', updateColor);

    return () => {
      element.removeEventListener('animationiteration', updateColor);
      element.style.removeProperty('--frame-shadow-color');
    };
  }, [shadowRef, colors]);
};
