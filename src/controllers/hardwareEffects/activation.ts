import type { HardwarePlayback, VibrationEffectOptions } from '@active-book/types';

import type { Timer } from '@types';

import type { store as appStore } from '@store';
import { mainSelectors } from '@store/main';

import { isEffectActive } from '@utils/effects/lifetime';

import type { HardwareRegistry } from './context';
import type { DevicePlay } from './hooks/useHardwareDevice';

export type HardwareOutput = {
  play: (options: DevicePlay) => void | Promise<void>;
  stop: () => void;
  cancelPending: () => void;
  enabled: () => boolean;
  stopSignal: () => AbortSignal;
};

type ActivationOptionsStore = Pick<typeof appStore, 'getState' | 'subscribe'>;

type ActivationOptions = {
  store: ActivationOptionsStore;
  sessionId: string;
  id: string;
  readDescription: () => VibrationEffectOptions | undefined;
  output: HardwareOutput;
  registry: HardwareRegistry | null;
  reader: boolean;
};

type Activation = {
  visitId: number;
  controller: HardwarePlayback;
};

type ScheduleOptions = {
  presentedAt: number;
  delay: number;
  isCurrent: () => boolean;
};

const MAX_TIMER_DELAY = 2 ** 31 - 1;

type Scheduled = {
  cancel: () => void;
  allowPhysical: boolean;
};

export const observeHardwareActivation = ({
  store,
  sessionId,
  id,
  readDescription,
  output,
  registry,
  reader,
}: ActivationOptions) => {
  let active: Activation | undefined;
  let scheduled: Scheduled | undefined;
  let targetVisitId: number | undefined;

  const cancelAutoplay = () => {
    scheduled?.cancel();
  };

  const stop = () => {
    cancelAutoplay();
    output.stop();
  };

  const reset = () => {
    const previous = active;

    if (!previous) {
      return;
    }

    active = undefined;

    if (registry?.get(id) === previous.controller) {
      registry.delete(id);
    }

    stop();
  };

  const activate = (visitId: number) => {
    const isCurrent = () => {
      const state = store.getState();
      const { bookSessionId, visit } = state.main;

      const description = readDescription();

      const isCurrentSession = bookSessionId === sessionId;
      const isCurrentActivation = active === activation;

      if (!isCurrentSession || !isCurrentActivation) {
        return false;
      }

      if (!description || !visit) {
        return false;
      }

      const restartsOnPageEnter = description.autoPlay === 'onPageEnter';

      if (restartsOnPageEnter && visit.id !== visitId) {
        return false;
      }

      return isEffectActive(description.lifetime, mainSelectors.page(state));
    };

    const controller: HardwarePlayback = {
      play: () => {
        const canPlay = isCurrent();

        if (!canPlay) {
          return;
        }

        cancelAutoplay();

        const duration = readDescription()?.duration;

        const hasDuration = duration !== undefined && duration > 0;

        if (!hasDuration) {
          return;
        }

        return output.play({ duration, isCurrent });
      },
      pause: () => {},
      stop: () => {
        if (active === activation) {
          stop();
        }
      },
    };

    const activation = { visitId, controller };

    active = activation;

    if (registry?.has(id)) {
      throw new Error(`Duplicate active hardware effect: "${id}"`);
    }

    registry?.set(id, controller);

    return { isCurrent };
  };

  const schedule = ({
    presentedAt,
    delay,
    isCurrent,
  }: ScheduleOptions) => {
    const signal = output.stopSignal();

    if (document.hidden) {
      return;
    }

    let timer: Timer;

    const deadline = presentedAt + delay;

    const cancel = () => {
      clearTimeout(timer);

      signal.removeEventListener('abort', cancel);

      if (scheduled === attempt) {
        scheduled = undefined;
      }
    };

    const allowPhysical = output.enabled();

    const attempt = {
      cancel,
      allowPhysical,
    };

    const run = () => {
      const remaining = Math.ceil(deadline - performance.now());

      if (remaining > 0) {
        timer = setTimeout(run, Math.min(remaining, MAX_TIMER_DELAY));

        return;
      }

      cancel();

      const isCurrentActivation = isCurrent();

      if (!isCurrentActivation || signal.aborted) {
        return;
      }

      if (document.hidden) {
        return;
      }

      const duration = readDescription()?.duration;

      void output.play({
        duration,
        isCurrent,
        allowPhysical: attempt.allowPhysical,
      });
    };

    scheduled = attempt;

    signal.addEventListener('abort', cancel, { once: true });

    const remaining = Math.max(0, Math.ceil(deadline - performance.now()));

    timer = setTimeout(run, Math.min(remaining, MAX_TIMER_DELAY));
  };

  const reconcile = () => {
    const state = store.getState();
    const { bookSessionId, visit } = state.main;

    const description = readDescription();

    const isCurrentSession = bookSessionId === sessionId;
    const hasVisit = !!visit;
    const hasDescription = !!description;

    if (!isCurrentSession || !hasVisit || !hasDescription) {
      reset();

      targetVisitId = undefined;

      return;
    }

    if (scheduled) {
      const isEnabled = output.enabled();

      if (!isEnabled) {
        scheduled.allowPhysical = false;
      }
    }

    const page = mainSelectors.page(state);

    const inScope = isEffectActive(description.lifetime, page);
    const autoPlay = description.autoPlay ?? 'never';
    const replacesOnReveal = autoPlay === 'onPageEnter';

    if (targetVisitId !== visit.id) {
      targetVisitId = visit.id;

      if (!inScope || replacesOnReveal) {
        cancelAutoplay();
        output.cancelPending();
      }
    }

    const { presentedAt } = visit;

    if (presentedAt === null) {
      return;
    }

    if (!inScope) {
      reset();

      return;
    }

    if (active) {
      if (!replacesOnReveal || active.visitId === visit.id) {
        return;
      }

      reset();
    }

    const { isCurrent } = activate(visit.id);

    const canAutoplay = reader && autoPlay !== 'never';
    const hasDuration = description.duration > 0;

    if (!canAutoplay || !hasDuration) {
      return;
    }

    const delay = description.delay ?? 0;

    schedule({
      presentedAt,
      delay,
      isCurrent,
    });
  };

  const unsubscribe = store.subscribe(reconcile);

  reconcile();

  const dispose = () => {
    unsubscribe();
    reset();
  };

  return {
    cancelAutoplay,
    reconcile,
    dispose,
  };
};
