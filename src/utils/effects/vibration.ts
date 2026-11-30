import type { DevicePulse } from './deviceOwnership';

import { createDeviceOwnership } from './deviceOwnership';
import { getNativeHardware } from './nativeHardware';

let webMayBeVibrating = false;

const vibrate = (duration: number, signal: AbortSignal) => {
  const native = getNativeHardware()?.vibration;

  if (native) {
    return native.vibrate(duration, signal);
  }

  if (typeof navigator.vibrate !== 'function') {
    return duration === 0;
  }

  const isStop = duration === 0;

  if (isStop && !webMayBeVibrating) {
    return true;
  }

  const applied = navigator.vibrate(duration);

  // The browser cancels its own vibration when the document becomes hidden.
  if (isStop && document.hidden) {
    webMayBeVibrating = false;

    return true;
  }

  if (applied) {
    webMayBeVibrating = !isStop;
  }

  return applied;
};

const ownership = createDeviceOwnership('vibration', (signal) => {
  return vibrate(0, signal);
});

export const createVibrationClient = ownership.createClient;
export const stopAllVibration = ownership.stopAll;
export const getVibrationStopSignal = ownership.getSignal;

export const canUseVibration = () => {
  const native = getNativeHardware()?.vibration;

  return !!native || typeof navigator.vibrate === 'function';
};

type VibrationStart = {
  duration: number;
  canStart: () => boolean;
};

export const startVibration = (pulse: DevicePulse, { duration, canStart }: VibrationStart) => {
  if (!Number.isFinite(duration) || duration <= 0) {
    pulse.stop();

    return Promise.resolve(false);
  }

  const activate = (signal: AbortSignal) => {
    return vibrate(duration, signal);
  };

  return pulse.start({
    canStart,
    activate,
  });
};
