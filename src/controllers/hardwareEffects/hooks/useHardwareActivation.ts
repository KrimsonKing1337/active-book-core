import {
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
} from 'react';

import type { VibrationEffectOptions } from '../../../../../active-book-types';

import { useStore } from '@store';

import { BookPresentationContext } from '@hooks/pagePresentation/context';

import { useAppMode } from '@components/App/AppModeContext';

import { type HardwareOutput, observeHardwareActivation } from '../activation';
import { HardwareEffectsContext } from '../context';

type Observer = ReturnType<typeof observeHardwareActivation>;

export const useHardwareActivation = (
  description: VibrationEffectOptions | undefined,
  output: HardwareOutput,
) => {
  const store = useStore();

  const reader = useAppMode() === 'reader';

  const sessionId = useContext(BookPresentationContext);
  const registry = useContext(HardwareEffectsContext);

  const id = description?.id;

  const current = useRef(description);
  const observer = useRef<Observer>(null);

  useLayoutEffect(() => {
    current.current = description;
    observer.current?.reconcile();
  }, [description]);

  useLayoutEffect(() => {
    if (!id || !sessionId) {
      return;
    }

    const readDescription = () => current.current;

    const activation = observeHardwareActivation({
      store,
      sessionId,
      id,
      readDescription,
      output,
      registry,
      reader,
    });

    observer.current = activation;

    return () => {
      observer.current = null;
      activation.dispose();
    };
  }, [
    id,
    output,
    reader,
    registry,
    sessionId,
    store,
  ]);

  return useCallback(() => {
    return observer.current?.cancelAutoplay();
  }, []);
};
