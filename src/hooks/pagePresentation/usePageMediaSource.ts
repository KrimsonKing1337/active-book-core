import { useMemo } from 'react';

import type { PreparePageResource } from './registerPageResource';

import { observeMediaReadiness } from './useMediaReadiness';
import { usePageResource } from './usePageResource';

/** Prepare a visit's media source while its player or image is not mounted. */
export const usePageMediaSource = (kind: 'image' | 'video', src: string) => {
  const prepare = useMemo<PreparePageResource>(() => (settle) => {
    const tag = kind === 'image' ? 'img' : 'video';
    const element = document.createElement(tag);

    if (element instanceof HTMLVideoElement) {
      element.preload = 'auto';
    }

    element.src = src;

    const stopObserving = observeMediaReadiness(element, settle);

    return () => {
      stopObserving?.();

      element.removeAttribute('src');

      if (element instanceof HTMLVideoElement) {
        element.load();
      }
    };
  }, [kind, src]);

  usePageResource(prepare);
};
