import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';

import type { FlashlightEffectOptions } from '@types';

import { useSelector } from '@store';

import { configSelectors } from '@store/config';
import { mainSelectors } from '@store/main';

import { useCanStartPageEffects, usePagePresented } from '@hooks/pagePresentation/context';

import type {
  FrameAnimation,
  FrameEffect,
  FrameShadowItem,
} from '@hooks/effects/frame/@types';

import { useFrameEffect } from '@hooks/effects/frame/useFrameEffect';
import { useFrameEffects } from '@hooks/effects/frame/useFrameEffects';

import type { DevicePulse } from '@utils/effects/deviceOwnership';

import { createFlashlightClient, startFlashlight } from '@utils/effects/flashlight';

type FlashlightRun = {
  pulse: DevicePulse;
  duration: number | undefined;
  isCurrent: () => boolean;
};

export const useFlashlight = (options: Partial<FlashlightEffectOptions> = {}) => {
  const canStart = useCanStartPageEffects();
  const presented = usePagePresented();

  const currentPage = useSelector(mainSelectors.page);
  const flashlightEnabled = useSelector(configSelectors.flashlight);
  const theme = useSelector(configSelectors.theme);

  const {
    id,
    page,
    duration = 0,
    delay = 0,
    playOnLoad = false,
    withFrameShadow = false,
    speed = 150,
  } = options;

  const color = theme === 'dark' ? '#fff' : '#9addf4';

  const generatedId = useId();
  const shadowEffectId = `flashlight-frame-${generatedId}`;
  const shadowId = 'glow';

  const shadowStyle = { color };

  const shadowAnimation: FrameAnimation = {
    preset: 'pulse',
    duration: speed,
  };

  const shadow: FrameShadowItem = {
    id: shadowId,
    sides: ['left', 'right'],
    style: shadowStyle,
    hidden: true,
    animation: shadowAnimation,
  };

  let shadowEffect: FrameEffect | null = null;

  if (withFrameShadow) {
    shadowEffect = {
      id: shadowEffectId,
      kind: 'shadow',
      layer: 'overlay',
      shadow,
    };
  }

  useFrameEffect(shadowEffect);

  const { updateShadow } = useFrameEffects();

  const [hardware] = useState(createFlashlightClient);

  const finishPreview = useRef<(() => void) | null>(null);

  const off = hardware.stop;

  const play = useCallback(async ({
    pulse,
    duration,
    isCurrent,
  }: FlashlightRun) => {
    const canPlay = () => {
      const hasCurrentVisit = isCurrent();

      return !pulse.signal.aborted && !document.hidden && hasCurrentVisit;
    };

    const isEffectEnabled = flashlightEnabled || withFrameShadow;
    const canStartPulse = canPlay();

    if (!isEffectEnabled || !canStartPulse) {
      pulse.stop();

      return;
    }

    const playHardware = async () => {
      const started = await startFlashlight(pulse, { duration, canStart: canPlay });

      const durationIsValid = duration && duration > 0;

      if (started && durationIsValid && !pulse.signal.aborted) {
        await new Promise<void>((resolve) => {
          pulse.signal.addEventListener('abort', () => resolve(), { once: true });
        });
      }
    };

    let hardwarePlayback: Promise<void> | undefined;

    if (flashlightEnabled) {
      hardwarePlayback = playHardware();
    }

    if (!withFrameShadow) {
      await hardwarePlayback;

      return;
    }

    // Frame feedback is available even while the physical device is asking for permission.
    finishPreview.current?.();

    updateShadow({
      effectId: shadowEffectId,
      shadowId,
      changes: { hidden: false },
    });

    const framePlayback = new Promise<void>((resolve) => {
      let timer: ReturnType<typeof setTimeout> | undefined;

      const finish = () => {
        clearTimeout(timer);
        pulse.signal.removeEventListener('abort', finish);
        finishPreview.current = null;

        updateShadow({
          effectId: shadowEffectId,
          shadowId,
          changes: { hidden: true },
        });

        resolve();
      };

      finishPreview.current = finish;

      pulse.signal.addEventListener('abort', finish, { once: true });

      if (duration && duration > 0) {
        timer = setTimeout(finish, duration);
      } else {
        resolve();
      }
    });

    await Promise.all([hardwarePlayback, framePlayback]);
  }, [
    flashlightEnabled,
    withFrameShadow,
    updateShadow,
    shadowEffectId,
  ]);

  const on = useCallback((duration?: number, isCurrent: () => boolean = () => true) => {
    const pulse = hardware.prepare();

    return play({
      pulse,
      duration,
      isCurrent,
    });
  }, [hardware, play]);

  // Preserve the original imperative hook's behavior on unmount.
  useEffect(() => {
    return () => {
      off();
    };
  }, [off]);

  useEffect(() => {
    if (!presented) {
      return;
    }

    const canStartPlayback = canStart();

    if (!canStartPlayback) {
      return;
    }

    if (!id || page !== currentPage) {
      return;
    }

    if (!playOnLoad || duration <= 0) {
      return;
    }

    // A visual frameShadow imitation is allowed even without a physical torch.
    if (!flashlightEnabled && !withFrameShadow) {
      return;
    }

    const pulse = hardware.prepare();

    const timer = setTimeout(() => {
      void play({
        pulse,
        duration,
        isCurrent: canStart,
      });
    }, delay);

    return () => {
      clearTimeout(timer);
      pulse.stop();
    };
  }, [
    currentPage,
    presented,
    canStart,
    flashlightEnabled,
    id,
    page,
    duration,
    delay,
    playOnLoad,
    withFrameShadow,
    hardware,
    play,
  ]);

  return {
    flashlightOff: off,
    flashlightOn: on,
  };
};
