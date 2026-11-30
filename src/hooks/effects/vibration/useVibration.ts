import { useCallback, useMemo } from 'react';

import type { VibrationEffectOptions } from '@types';

import {
  type DevicePlay,
  useHardwareDevice,
  useHardwareActivation,
} from '@controllers/hardwareEffects/hooks';

import { getDeviceDriver } from '@hooks/effects/vibration/utils';

import { useVibrationPreview } from './useVibrationPreview';

const driver = getDeviceDriver();

export const useVibration = (options?: VibrationEffectOptions) => {
  const device = useHardwareDevice(driver);
  const { start: startPreview, stop: stopPreview } = useVibrationPreview(options?.lifetime);

  const play = useCallback((input: DevicePlay) => {
    const { duration = 0, isCurrent } = input;

    if (document.hidden) {
      return;
    }

    const canPlay = isCurrent();

    if (!canPlay) {
      return;
    }

    const hasValidDuration = Number.isFinite(duration) && duration > 0;

    if (!hasValidDuration) {
      return;
    }

    startPreview(duration);
    void device.play(input);
  }, [device, startPreview]);

  const stop = useCallback(() => {
    device.stop();
    stopPreview();
  }, [device, stopPreview]);

  const output = useMemo(() => ({
    play,
    stop,
    cancelPending: device.cancelPending,
    enabled: device.enabled,
    stopSignal: device.stopSignal,
  }), [
    device,
    play,
    stop,
  ]);

  const cancelAutoplay = useHardwareActivation(options, output);

  const vibrationOn = useCallback((duration: number) => {
    cancelAutoplay();

    play({
      duration,
      isCurrent: () => true,
    });
  }, [cancelAutoplay, play]);

  const vibrationOff = useCallback(() => {
    cancelAutoplay();
    stop();
  }, [cancelAutoplay, stop]);

  return { vibrationOff, vibrationOn };
};
