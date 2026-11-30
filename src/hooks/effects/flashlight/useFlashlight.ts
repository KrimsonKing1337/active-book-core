import {
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';

import type { FlashlightEffectOptions } from '@types';

import { useSelector } from '@store';
import { configSelectors } from '@store/config';

import {
  type DeviceDriver,
  type DevicePlay,

  useHardwareActivation,
  usePulseFeedback,
  useHardwareDevice,
  waitForPulseEnd,
} from '@controllers/hardwareEffects/hooks';

import type { FrameEffect } from '@hooks/effects/frame/@types';
import { useFrameEffect, useFrameEffects } from '@hooks/effects/frame';

import {
  createFlashlightClient,
  getFlashlightStopSignal,
  startFlashlight,
} from '@utils/effects/flashlight';

const driver: DeviceDriver = {
  enabled: configSelectors.flashlight,
  createClient: createFlashlightClient,
  start: startFlashlight,
  stopSignal: getFlashlightStopSignal,
};

export type UseFlashlightOptions = Partial<FlashlightEffectOptions>;

export const useFlashlight = (options: UseFlashlightOptions = {}) => {
  const {
    id,
    lifetime,
    duration,
    delay,
    autoPlay,
    withFrameShadow = false,
    speed = 150,
  } = options;

  const theme = useSelector(configSelectors.theme);

  const device = useHardwareDevice(driver);
  const { updateShadow } = useFrameEffects();

  const effectId = `flashlight-frame-${useId()}`;
  const shadowId = 'glow';

  let frame: FrameEffect | null = null;
  let color = '#9addf4';

  if (theme === 'dark') {
    color = '#fff';
  }

  if (withFrameShadow) {
    frame = {
      id: effectId,
      kind: 'shadow',
      layer: 'overlay',
      shadow: {
        id: shadowId,
        sides: ['left', 'right'],
        style: { color },
        hidden: true,
        animation: { preset: 'pulse', duration: speed },
      },
    };
  }

  useFrameEffect(frame, lifetime);

  const setVisible = useCallback((visible: boolean) => {
    updateShadow({
      effectId,
      shadowId,
      changes: { hidden: !visible },
    });
  }, [effectId, updateShadow]);

  const { start: startPreview, stop: stopPreview } = usePulseFeedback(setVisible);

  const previewEnabled = useRef(withFrameShadow);

  useLayoutEffect(() => {
    previewEnabled.current = withFrameShadow;

    if (!withFrameShadow) {
      stopPreview();
    }
  }, [stopPreview, withFrameShadow]);

  const play = useCallback(async (input: DevicePlay) => {
    const { duration, isCurrent } = input;

    if (document.hidden) {
      return;
    }

    const canPlay = isCurrent();

    if (!canPlay) {
      return;
    }

    const playDevice = async () => {
      const pulse = await device.play(input);

      const hasDuration = duration !== undefined && duration > 0;

      if (pulse && hasDuration) {
        await waitForPulseEnd(pulse);
      }
    };

    let preview: Promise<void> | undefined;

    if (previewEnabled.current) {
      preview = startPreview({
        duration,
        signal: device.stopSignal(),
      });
    }

    const devicePlayback = playDevice();

    await Promise.all([devicePlayback, preview]);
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

  let description: FlashlightEffectOptions | undefined;

  if (id && lifetime && duration !== undefined) {
    description = {
      id,
      lifetime,
      duration,
      delay,
      autoPlay,
    };
  }

  const cancelAutoplay = useHardwareActivation(description, output);

  const flashlightOn = useCallback((
    duration?: number,
    isCurrent: () => boolean = () => true,
  ) => {
    cancelAutoplay();

    return play({ duration, isCurrent });
  }, [cancelAutoplay, play]);

  const flashlightOff = useCallback(() => {
    cancelAutoplay();
    stop();
  }, [cancelAutoplay, stop]);

  return { flashlightOff, flashlightOn };
};
