import { store } from '@store';
import { mainActions } from '@store/main';

import { type DevicePulse, createDeviceOwnership } from './deviceOwnership';
import { getNativeHardware } from './nativeHardware';

import {
  canPrepareWebFlashlight,
  deactivateWebFlashlight,
  prepareWebFlashlight,
  releaseWebFlashlight,
  setWebFlashlight,
} from './webFlashlight';

const ownership = createDeviceOwnership('flashlight', (signal) => {
  const native = getNativeHardware()?.flashlight;

  if (native) {
    return native.setEnabled(false, signal);
  }

  return deactivateWebFlashlight();
});

export const createFlashlightClient = ownership.createClient;
export const getFlashlightStopSignal = ownership.getSignal;

export const stopAllFlashlight = () => {
  const stopped = ownership.stopAll();
  // Ending the track also disables writes already dispatched to the browser.
  releaseWebFlashlight();

  return stopped;
};

export const shouldRequestCamera = () => {
  const native = getNativeHardware()?.flashlight;
  const canUseCamera = canPrepareWebFlashlight();

  return !native && canUseCamera;
};

const prepareFlashlightTransport = async (signal: AbortSignal) => {
  if (signal.aborted) {
    return null;
  }

  try {
    const native = getNativeHardware()?.flashlight;

    if (native) {
      const supported = await native.isAvailable(signal);

      if (signal.aborted) {
        return null;
      }

      if (supported) {
        store.dispatch(mainActions.setIsFlashlightAvailable('native'));
        store.dispatch(mainActions.setFlashlightProblems(''));

        return (activation: AbortSignal) => {
          return native.setEnabled(true, activation);
        };
      }
    } else {
      const track = await prepareWebFlashlight(signal);

      if (signal.aborted) {
        return null;
      }

      if (track) {
        store.dispatch(mainActions.setIsFlashlightAvailable('web'));
        store.dispatch(mainActions.setFlashlightProblems(''));

        return () => {
          return setWebFlashlight(true, track);
        };
      }
    }

    store.dispatch(mainActions.setIsFlashlightAvailable(false));
    store.dispatch(mainActions.setFlashlightProblems('Вспышка не найдена'));
  } catch (error) {
    if (signal.aborted) {
      return null;
    }

    store.dispatch(mainActions.setIsFlashlightAvailable(false));
    store.dispatch(mainActions.setFlashlightProblems('Не удалось получить доступ к вспышке'));

    console.error('Failed to prepare flashlight', error);
  }

  return null;
};

export const prepareFlashlight = async (signal: AbortSignal) => {
  if (!document.hidden) {
    const preparation = AbortSignal.any([signal, ownership.getSignal()]);

    await prepareFlashlightTransport(preparation);
  }
};

type FlashlightStart = {
  duration: number | undefined;
  canStart: () => boolean;
};

export const startFlashlight = async (pulse: DevicePulse, { duration, canStart }: FlashlightStart) => {
  if (pulse.signal.aborted || !canStart()) {
    pulse.stop();

    return false;
  }

  const activate = await prepareFlashlightTransport(pulse.signal);

  if (!activate) {
    return false;
  }

  return pulse.start({
    activate,
    canStart,
    duration: duration ?? 0,
  });
};
