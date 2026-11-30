import {
  type Ref,
  type RefObject,
  useLayoutEffect,
} from 'react';

import type { VisualPlayback } from '@active-book/types';

import { createVideoPlayback, disposeVideo } from '../utils';
import { reportUnexpectedVideoError } from '../utils/errors';

type ControlledVideo = {
  source: string;
  controller?: Ref<VisualPlayback>;
};

type Intent = 'playing' | 'paused' | 'stopped';

/** A visual background owns playback, including requests made while media is loading. */
export const useControlledVideoPlayback = (
  elementRef: RefObject<HTMLVideoElement | null>,
  options: ControlledVideo,
) => {
  const { controller, source } = options;

  useLayoutEffect(() => {
    const element = elementRef.current;

    if (!element || !controller) {
      return;
    }

    let connected = true;

    const playback = createVideoPlayback(element);
    playback.resetOnDispose = true;

    let intent: Intent = 'stopped';

    const applyHalt = () => {
      if (!element.paused) {
        element.pause();
      }

      if (intent === 'stopped' && element.currentTime !== 0) {
        element.currentTime = 0;
      }
    };

    const isCurrent = () => {
      const sourceIsTheSame = element.getAttribute('src') === source;
      const isConnected = connected && element.isConnected;

      return isConnected && sourceIsTheSame;
    };

    const reject = (error: unknown, version: number) => {
      if (isCurrent() && playback.version === version) {
        playback.pending = false;

        if (element.paused) {
          intent = 'paused';
        }

        reportUnexpectedVideoError(source, error);
      }
    };

    const handleLatePlay = () => {
      if (isCurrent() && intent !== 'playing') {
        applyHalt();
      }
    };

    const play = () => {
      if (!isCurrent()) {
        return;
      }

      intent = 'playing';

      const isPlaying = !element.paused && !element.ended;

      if (playback.pending || isPlaying) {
        return;
      }

      if (element.ended) {
        element.currentTime = 0;
      }

      const version = ++playback.version;
      playback.pending = true;

      try {
        return element.play().then(() => {
          handleLatePlay();

          if (playback.version === version) {
            playback.pending = false;
          }
        }, (error: unknown) => {
          reject(error, version);
        });
      } catch (error) {
        reject(error, version);
      }
    };

    const halt = (nextIntent: 'paused' | 'stopped') => {
      if (!isCurrent()) {
        return;
      }

      intent = nextIntent;

      playback.version += 1;
      playback.pending = false;

      // Native pause cancels a play request even before the first frame becomes available.
      element.pause();
      applyHalt();
    };

    element.addEventListener('play', handleLatePlay);

    const commands: VisualPlayback = {
      play,
      pause: () => halt('paused'),
      stop: () => halt('stopped'),
    };

    let detach: (() => void) | undefined;

    if (typeof controller === 'function') {
      const cleanup = controller(commands);

      detach = () => {
        if (cleanup) {
          cleanup();
        } else {
          controller(null);
        }
      };
    } else {
      controller.current = commands;

      detach = () => {
        controller.current = null;
      };
    }

    return () => {
      connected = false;

      element.removeEventListener('play', handleLatePlay);

      detach();

      queueMicrotask(() => {
        if (!element.isConnected) {
          disposeVideo(playback);
        }
      });
    };
  }, [
    controller,
    elementRef,
    source,
  ]);
};
