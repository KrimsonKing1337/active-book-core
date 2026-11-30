import type { Timer } from '@types';

type DeviceOperation = (signal: AbortSignal) => boolean | Promise<boolean>;

type PulseStart = {
  activate: DeviceOperation;
  canStart?: () => boolean;
  duration?: number;
};

export type DevicePulse = {
  signal: AbortSignal;
  start: (options: PulseStart) => Promise<boolean>;
  stop: () => void;
};

export const createDeviceOwnership = (device: string, deactivate: DeviceOperation) => {
  let session = new AbortController();

  let owner: DevicePulse | undefined;
  let physicalOperations = Promise.resolve();

  // Only physical writes share this barrier. Permission checks and delays run outside it.
  const write = <Result>(operation: () => Promise<Result>): Promise<Result> => {
    const result = physicalOperations.then(operation);

    physicalOperations = result.then(() => {}, (error: unknown) => {
      console.error(`Could not control ${device}`, error);
    });

    return result;
  };

  const turnOff = async () => {
    const signal = new AbortController().signal;
    const stopped = await deactivate(signal);

    if (!stopped) {
      throw new Error(`Could not turn off ${device}`);
    }
  };

  const createClient = () => {
    let pending: DevicePulse | undefined;
    let running: DevicePulse | undefined;

    const prepare = (): DevicePulse => {
      pending?.stop();

      const cancellation = new AbortController();
      const { signal } = cancellation;

      let timer: Timer;
      let hasRequestedStart = false;

      const stop = () => {
        if (signal.aborted) {
          return;
        }

        cancellation.abort();

        clearTimeout(timer);

        if (pending === pulse) {
          pending = undefined;
        }

        if (running === pulse) {
          running = undefined;
        }

        if (owner === pulse) {
          void write(async () => {
            if (owner === pulse) {
              await turnOff();

              owner = undefined;
            }
          });
        }
      };

      const start = async ({
        activate,
        canStart = () => true,
        duration,
      }: PulseStart) => {
        if (signal.aborted || hasRequestedStart) {
          return false;
        }

        hasRequestedStart = true;

        return write(async () => {
          if (signal.aborted || !canStart()) {
            return false;
          }

          const activated = await activate(signal);

          if (!activated) {
            return false;
          }

          const previous = owner;
          const canKeepPlaying = !signal.aborted && canStart();

          if (!canKeepPlaying) {
            // The transport applied a start that was cancelled before its acknowledgement.
            owner = undefined;

            previous?.stop();
            await turnOff();

            return false;
          }

          owner = pulse;
          pending = undefined;
          running = pulse;

          if (duration !== undefined && duration > 0) {
            timer = setTimeout(stop, duration);
          }

          previous?.stop();

          return !signal.aborted;
        }).catch(() => false);
      };

      const pulse = {
        signal,
        start,
        stop,
      };

      session.signal.addEventListener('abort', stop, {
        once: true,
        signal,
      });

      pending = pulse;

      return pulse;
    };

    const stop = () => {
      pending?.stop();
      running?.stop();
    };

    return { prepare, stop };
  };

  const stopAll = () => {
    const previousSession = session;

    session = new AbortController();
    owner = undefined;

    // Queue the unconditional stop before abort handlers can request another write.
    const stopped = write(turnOff);

    previousSession.abort();

    return stopped;
  };

  const getSignal = () => session.signal;

  return {
    createClient,
    getSignal,
    stopAll,
  };
};
