import {
  useCallback,
  useLayoutEffect,
  useRef,
} from 'react';

import type { Timer } from '@types';

type FeedbackOptions = {
  duration?: number;
  signal?: AbortSignal;
};

export type UsePulseFeedbackSetVisible = (visible: boolean) => void;
type FinishFeedback = () => void;

export const usePulseFeedback = (setVisible: UsePulseFeedbackSetVisible) => {
  const current = useRef<FinishFeedback | null>(null);
  const target = useRef(setVisible);

  useLayoutEffect(() => {
    target.current = setVisible;
  }, [setVisible]);

  const stop = useCallback(() => {
    current.current?.();
  }, []);

  const start = useCallback(({ duration, signal }: FeedbackOptions) => {
    stop();

    if (signal?.aborted) {
      return Promise.resolve();
    }

    return new Promise<void>((resolve) => {
      let timer: Timer;

      const finish = () => {
        clearTimeout(timer);

        signal?.removeEventListener('abort', finish);

        if (current.current === finish) {
          current.current = null;
          target.current(false);
        }

        resolve();
      };

      current.current = finish;

      signal?.addEventListener('abort', finish, { once: true });

      target.current(true);

      if (duration && duration > 0) {
        timer = setTimeout(finish, duration);
      } else {
        resolve();
      }
    });
  }, [stop]);

  useLayoutEffect(() => {
    return stop;
  }, [stop]);

  return { start, stop };
};
