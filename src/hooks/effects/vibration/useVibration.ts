import { useCallback, useMemo } from 'react';

import type { VibrationEffectOptions } from '@types';

import { configSelectors } from '@store/config';
import { mainSelectors } from '@store/main';

import {
  type DeviceDriver,
  type DevicePlay,
  useHardwareDevice,
} from '@controllers/hardwareEffects/device';
import { useHardwareActivation } from '@controllers/hardwareEffects/useHardwareActivation';

import {
  canUseVibration,
  createVibrationClient,
  getVibrationStopSignal,
  startVibration,
} from '@utils/effects/vibration';

import { useVibrationPreview } from './useVibrationPreview';

const driver: DeviceDriver = {
  enabled: configSelectors.vibration,
  available: (state) => mainSelectors.isVibrationAvailable(state) ?? canUseVibration(),
  createClient: createVibrationClient,
  start: (pulse, { duration = 0, canStart }) => startVibration(pulse, { duration, canStart }),
  stopSignal: getVibrationStopSignal,
};

export const useVibration = (options?: VibrationEffectOptions) => {
  const device = useHardwareDevice(driver);
  const { start: startPreview, stop: stopPreview } = useVibrationPreview(options?.lifetime);

  const play = useCallback((input: DevicePlay) => {
    const { duration = 0, isCurrent } = input;

    if (document.hidden || !isCurrent() || !Number.isFinite(duration) || duration <= 0) {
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
    play({ duration, isCurrent: () => true });
  }, [cancelAutoplay, play]);

  const vibrationOff = useCallback(() => {
    cancelAutoplay();
    stop();
  }, [cancelAutoplay, stop]);

  return { vibrationOff, vibrationOn };
};
