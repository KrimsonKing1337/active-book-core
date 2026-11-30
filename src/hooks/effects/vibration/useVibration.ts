import {
  useCallback,
  useEffect,
  useState,
} from 'react';

import type { VibrationEffectOptions } from '@types';

import { useSelector } from '@store';

import { configSelectors } from '@store/config';
import { mainSelectors } from '@store/main';

import { useCanStartPageEffects, usePagePresented } from '@hooks/pagePresentation/context';

import { useAppMode } from '@components/App/AppModeContext';

import type { DevicePulse } from '@utils/effects/deviceOwnership';

import { createVibrationClient, startVibration } from '@utils/effects/vibration';

import { useVibrationPreview } from './useVibrationPreview';

export type UseVibrationPlayOptions = {
  duration: number;
  isCurrent: () => boolean;
};

export const useVibration = (options?: VibrationEffectOptions) => {
  const appMode = useAppMode();
  const canStart = useCanStartPageEffects();
  const presented = usePagePresented();
  const { start: startPreview, stop: stopPreview } = useVibrationPreview();

  const currentPage = useSelector(mainSelectors.page);
  const hasVibrationSupport = useSelector(mainSelectors.isVibrationAvailable);
  const isVibrationEnabledInSettings = useSelector(configSelectors.vibration);

  const id = options?.id;
  const page = options?.page;
  const duration = options?.duration ?? 0;
  const delay = options?.delay ?? 0;
  const playOnLoad = options?.playOnLoad ?? false;

  const [hardware] = useState(createVibrationClient);

  const play = useCallback((pulse: DevicePulse, options: UseVibrationPlayOptions) => {
    const { duration, isCurrent } = options;

    const canStart = () => {
      const hasCurrentVisit = isCurrent();

      return !pulse.signal.aborted && !document.hidden && hasCurrentVisit;
    };

    if (!canStart()) {
      pulse.stop();

      return;
    }

    startPreview(duration);

    const isVibrationAllowedInMode = appMode !== 'editor' || isVibrationEnabledInSettings;

    // The visual preview works without a motor. Reader imperative calls keep their current policy.
    const canVibrate = hasVibrationSupport && isVibrationAllowedInMode;

    if (canVibrate) {
      void startVibration(pulse, { duration, canStart });
    }
  }, [
    appMode,
    hasVibrationSupport,
    isVibrationEnabledInSettings,
    startPreview,
  ]);

  const on = useCallback((duration: number) => {
    const pulse = hardware.prepare();

    play(pulse, {
      duration,
      isCurrent: () => true,
    });
  }, [hardware, play]);

  const off = useCallback(() => {
    hardware.stop();
    stopPreview();
  }, [hardware, stopPreview]);

  // Keep the existing imperative useVibration() behavior: stop a running vibration on unmount
  useEffect(() => {
    return () => {
      off();
    };
  }, [off]);

  // Declarative behavior is available through both useVibration(options) and <Vibration />
  useEffect(() => {
    if (!presented) {
      return;
    }

    if (!canStart() || !id) {
      return;
    }

    if (currentPage !== page || !playOnLoad) {
      return;
    }

    if (!hasVibrationSupport || !isVibrationEnabledInSettings) {
      return;
    }

    if (duration <= 0) {
      return;
    }

    const pulse = hardware.prepare();

    const start = () => play(pulse, {
      duration,
      isCurrent: canStart,
    });

    let timer: ReturnType<typeof setTimeout> | undefined;

    if (delay <= 0) {
      start();
    } else {
      timer = setTimeout(start, delay);
    }

    return () => {
      clearTimeout(timer);

      pulse.stop();
      stopPreview();
    };
  }, [
    currentPage,
    presented,
    hasVibrationSupport,
    isVibrationEnabledInSettings,
    id,
    page,
    duration,
    delay,
    playOnLoad,
    canStart,
    hardware,
    play,
    stopPreview,
  ]);

  return {
    vibrationOff: off,
    vibrationOn: on,
  };
};
