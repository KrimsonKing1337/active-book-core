import { useLayoutEffect, useState } from 'react';

import { type RootState, useStore } from '@store';

import type { DevicePulse } from '@utils/effects/deviceOwnership';

export type DevicePlay = {
  duration?: number;
  isCurrent: () => boolean;
  allowPhysical?: boolean;
};

type Start = {
  duration: number | undefined;
  canStart: () => boolean;
};

export type DeviceDriverCreateClient = () => {
  prepare: () => DevicePulse;
  stop: () => void;
};

export type DeviceDriver = {
  enabled: (state: RootState) => boolean;
  available?: (state: RootState) => boolean | null;
  createClient: DeviceDriverCreateClient;
  start: (pulse: DevicePulse, options: Start) => Promise<boolean>;
  stopSignal: () => AbortSignal;
};

export const waitForPulseEnd = (pulse: DevicePulse) => {
  if (pulse.signal.aborted) {
    return Promise.resolve();
  }

  return new Promise<void>((resolve) => {
    pulse.signal.addEventListener('abort', () => resolve(), { once: true });
  });
};

export const useHardwareDevice = (driver: DeviceDriver) => {
  const store = useStore();

  const [device] = useState(() => {
    const client = driver.createClient();

    let pending: DevicePulse | undefined;

    const cancelPending = () => {
      pending?.stop();
      pending = undefined;
    };

    const stop = () => {
      cancelPending();
      client.stop();
    };

    const play = async ({
      duration,
      isCurrent,
      allowPhysical = true,
    }: DevicePlay) => {
      const canStart = () => {
        const state = store.getState();
        const isEnabled = driver.enabled(state);
        const isAvailable = driver.available?.(state) ?? true;
        const canUseDevice = isEnabled && isAvailable;
        const canStartPhysical = allowPhysical && canUseDevice;

        if (!canStartPhysical || document.hidden) {
          return false;
        }

        return isCurrent();
      };

      if (!canStart()) {
        return;
      }

      const pulse = client.prepare();

      pending = pulse;

      const started = await driver.start(pulse, { duration, canStart });

      if (pending === pulse) {
        pending = undefined;
      }

      if (!started) {
        pulse.stop();

        return;
      }

      return pulse;
    };

    const enabled = () => driver.enabled(store.getState());

    return {
      cancelPending,
      play,
      stop,
      stopSignal: driver.stopSignal,
      enabled,
    };
  });

  useLayoutEffect(() => {
    let enabled = device.enabled();

    const unsubscribe = store.subscribe(() => {
      const next = device.enabled();

      if (enabled && !next) {
        device.stop();
      }

      enabled = next;
    });

    return () => {
      unsubscribe();

      device.stop();
    };
  }, [device, store]);

  return device;
};
