import type {
  EffectAutoPlay,
  VisualEffectInstance,
  VisualPlayback,
} from '@active-book/types';

import { BACKGROUND_DEFINITION } from './constants';
import { callVisualPlayback } from './utils/controllers';

type Presentation = {
  visitId: number;
  effects: readonly VisualEffectInstance[];
  editor: boolean;
  canStart: () => boolean;
};

type ManualPlayback = {
  playback?: VisualPlayback;
  release: () => void;
  relinquish: () => void;
};

type Activation = {
  visitId: number;
  pending: boolean;
  reset: boolean;
  editorPreview: boolean;
  startedWith?: VisualPlayback;
  manual?: ManualPlayback;
};

const modeFor = (effect: VisualEffectInstance, editor: boolean): EffectAutoPlay => {
  if (!editor) {
    return effect.autoPlay ?? 'never';
  }

  // The existing canvas preview plays built-in video independently of its authored mode.
  if (effect.definitionId === BACKGROUND_DEFINITION && effect.params.kind === 'video') {
    return 'onRangeEnter';
  }

  return 'never';
};

type ReadPlayback = (id: string) => VisualPlayback | null;

export const createVisualPlaybackLifecycle = (readPlayback: ReadPlayback) => {
  const active = new Map<string, Activation>();
  const commands = new Set<string>();

  let preparingVisit: number | undefined;
  let presentation: Presentation | undefined;

  const canStart = (activation: Activation) => {
    return presentation?.visitId === activation.visitId && presentation.canStart();
  };

  const start = (id: string) => {
    const activation = active.get(id);

    const isSuppressed = commands.has(id) && !activation?.manual;

    if (!activation || isSuppressed || !canStart(activation)) {
      return;
    }

    const playback = readPlayback(id);

    if (!playback) {
      return;
    }

    const manual = activation.manual;

    if (manual) {
      if (!manual.playback) {
        manual.playback = playback;

        const isCurrent = () => activation.manual === manual && readPlayback(id) === playback;

        void callVisualPlayback({
          id,
          playback,
          isCurrent,
        }, 'play');
      }

      return;
    }

    const needsPreview = activation.editorPreview && activation.startedWith !== playback;

    if (!activation.pending && !needsPreview) {
      return;
    }

    activation.startedWith = playback;
    activation.pending = false;

    const isCurrent = () => {
      return active.get(id) === activation && readPlayback(id) === playback;
    };

    if (activation.reset) {
      callVisualPlayback({
        id,
        playback,
        isCurrent,
      }, 'stop');
    }

    if (isCurrent() && !commands.has(id) && canStart(activation)) {
      void callVisualPlayback({
        id,
        playback,
        isCurrent,
      }, 'play');
    }
  };

  const prepare = (visitId: number) => {
    if (preparingVisit !== visitId) {
      preparingVisit = visitId;

      commands.clear();
    }
  };

  const present = (next: Presentation) => {
    if (!next.canStart()) {
      return;
    }

    prepare(next.visitId);

    presentation = next;

    const ids = next.effects.map(({ id }) => id);
    const idsSet = new Set(ids);

    for (const idCur of active.keys()) {
      if (!idsSet.has(idCur)) {
        active.get(idCur)?.manual?.release();
        active.delete(idCur);
      }
    }

    for (const effectCur of next.effects) {
      const { id } = effectCur;

      const mode = modeFor(effectCur, next.editor);
      const previous = active.get(id);
      const isNewVisit = previous?.visitId !== next.visitId;

      if (isNewVisit) {
        previous?.manual?.release();

        const needsRangeStart = !previous || previous.pending;

        const reset = mode === 'onPageEnter';
        const startOnEntry = mode === 'onRangeEnter' && needsRangeStart;
        const editorPreview = next.editor && mode === 'onRangeEnter';

        active.set(id, {
          visitId: next.visitId,
          pending: reset || startOnEntry,
          reset,
          editorPreview,
          startedWith: previous?.startedWith,
        });
      }

      const activation = active.get(id);

      if ((mode === 'never' || commands.has(id)) && activation) {
        activation.pending = false;
      }

      start(id);
    }
  };

  const cancel = (id: string) => {
    commands.add(id);

    const activation = active.get(id);

    if (activation) {
      activation.pending = false;
      activation.manual?.relinquish();
    }
  };

  const playWhileActive = (id: string, signal: AbortSignal) => {
    const activation = active.get(id);

    if (signal.aborted || !activation || !canStart(activation)) {
      return;
    }

    activation.manual?.release();

    if (signal.aborted || active.get(id) !== activation) {
      return;
    }

    cancel(id);

    const relinquish = () => {
      signal.removeEventListener('abort', release);

      if (activation.manual === manual) {
        delete activation.manual;
      }
    };
    const release = () => {
      const owned = activation.manual === manual;

      relinquish();

      if (!owned) {
        return;
      }

      const { playback } = manual;

      if (playback && readPlayback(id) === playback) {
        void callVisualPlayback({
          id,
          playback,
          isCurrent: () => readPlayback(id) === playback,
        }, 'stop');
      }
    };
    const manual: ManualPlayback = { release, relinquish };

    activation.manual = manual;
    signal.addEventListener('abort', release, { once: true });
    start(id);
  };

  const clear = () => {
    presentation = undefined;
    preparingVisit = undefined;

    for (const activationCur of active.values()) {
      activationCur.manual?.release();
    }

    commands.clear();
    active.clear();
  };

  const forget = (id: string) => {
    active.get(id)?.manual?.release();
    commands.delete(id);
    active.delete(id);
  };

  return {
    prepare,
    present,
    start,
    playWhileActive,
    cancel,
    clear,
    forget,
  };
};
