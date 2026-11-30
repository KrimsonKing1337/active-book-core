import { useImperativeHandle } from 'react';

import type { Ref, RefObject } from 'react';

import type { VisualPlayback } from '@active-book/types';

const animatedNodes = (element: HTMLDivElement) => {
  return [...element.querySelectorAll<HTMLElement>('[data-frame-animation]')];
};

const reset = (element: HTMLDivElement) => {
  element.dataset.framePlayback = 'stopped';

  for (const node of animatedNodes(element)) {
    node.style.removeProperty('--frame-shadow-color');
    // Resolve the removal before a synchronous stop → play resumes CSS.
    node.getAnimations();
  }
};

export const useFramePlayback = (
  elementRef: RefObject<HTMLDivElement | null>,
  controller: Ref<VisualPlayback> | null,
) => {
  useImperativeHandle(controller, () => ({
    play: () => {
      const element = elementRef.current;

      if (!element) {
        return;
      }

      const animations = animatedNodes(element).flatMap((node) => node.getAnimations());

      if (animations.length && animations.every((animation) => animation.playState === 'finished')) {
        reset(element);
      }

      element.dataset.framePlayback = 'running';
    },
    pause: () => {
      const element = elementRef.current;

      if (element && element.dataset.framePlayback !== 'stopped') {
        element.dataset.framePlayback = 'paused';
      }
    },
    stop: () => {
      if (elementRef.current) {
        reset(elementRef.current);
      }
    },
  }), [elementRef]);
};
