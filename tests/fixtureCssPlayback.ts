import { type RefObject, useImperativeHandle } from 'react';

import type { VisualRendererProps } from '@active-book/types';

/** The legacy CSS probes keep a native animation to measure readiness and DOM continuity. */
export const useFixtureCssPlayback = (ref: VisualRendererProps['ref'], element: RefObject<HTMLElement | null>) => {
  useImperativeHandle(ref, () => {
    const animation = () => element.current?.getAnimations()[0];

    return {
      play: () => animation()?.play(),
      pause: () => animation()?.pause(),
      stop: () => {
        const current = animation();

        if (current) {
          current.pause();
          current.currentTime = 0;
        }
      },
    };
  }, [element]);
};
