import { store } from '@store';
import { mainSelectors } from '@store/main';

import { scrollDown, scrollUp } from '@utils/control/scroll';

type Fn = () => void;

export const addKeyboardControl = (goPrevPage: Fn, goNextPage: Fn) => {
  const narrativeElement = document.querySelector('#narrative');

  const listener = (e: KeyboardEvent) => {
    const hasModifierKey = e.ctrlKey || e.metaKey || e.altKey;

    if (e.defaultPrevented || hasModifierKey) {
      return;
    }

    const state = store.getState();
    const isPagePresented = mainSelectors.isPagePresented(state);
    const isWindowOpen = document.querySelector('[data-book-window-open="true"]') !== null;

    if (!isPagePresented || isWindowOpen) {
      return;
    }

    const { target } = e;
    const eventPath = e.composedPath();
    // Native controls can retarget events from the browser's shadow tree to the video.
    const isVideoControl = eventPath.some((nodeCur) => {
      return nodeCur instanceof HTMLVideoElement && nodeCur.controls;
    });

    const isTextInput = target instanceof HTMLElement
      && (target.isContentEditable || target.matches('input, textarea, select'));

    if (isVideoControl || isTextInput) {
      return;
    }

    if (e.key === 'Escape') {
      const focused = document.activeElement;
      const isAudioControl = target instanceof HTMLAudioElement && target.controls;
      const isExitingPresentation = document.fullscreenElement
        || document.querySelector(':is(dialog:modal, [popover]:popover-open)');

      if (
        !isExitingPresentation
        && !isAudioControl
        && !e.repeat
        && narrativeElement instanceof HTMLElement
        && focused !== narrativeElement
        && focused
        && eventPath.includes(focused)
        && narrativeElement.contains(focused)
      ) {
        narrativeElement.focus({ preventScroll: true });
      }

      return;
    }

    if (target instanceof Element && target.closest('[data-book-carousel]')) {
      return;
    }

    const { code, repeat } = e;

    if (code === 'ArrowLeft' || code === 'KeyA') {
      if (repeat) {
        return;
      }

      goPrevPage();

      return;
    }

    if (code === 'ArrowRight' || code === 'KeyD') {
      if (repeat) {
        return;
      }

      goNextPage();

      return;
    }

    const behavior = repeat ? 'auto' : 'smooth';
    const scrollSpeed = repeat ? 20 : 75;

    if (code === 'KeyW') {
      scrollUp({
        elem: narrativeElement as HTMLElement,
        behavior,
        scrollValue: scrollSpeed,
      });

      return;
    }

    if (code === 'KeyS') {
      scrollDown({
        elem: narrativeElement as HTMLElement,
        behavior,
        scrollValue: scrollSpeed,
      });

      return;
    }
  };

  const handlePageKeys = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') {
      listener(e);
    }
  };

  const handleEscape = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      listener(e);
    }
  };

  document.addEventListener('keydown', handlePageKeys);
  // Escape is a fallback after the focused component's own handling.
  window.addEventListener('keydown', handleEscape);

  return () => {
    document.removeEventListener('keydown', handlePageKeys);
    window.removeEventListener('keydown', handleEscape);
  };
};
