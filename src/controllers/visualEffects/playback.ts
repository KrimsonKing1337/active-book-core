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

type Activation = {
  visitId: number;
  pending: boolean;
  reset: boolean;
  editorPreview: boolean;
  startedWith?: VisualPlayback;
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

    if (!activation || commands.has(id)) {
      return;
    }

    if (!canStart(activation)) {
      return;
    }

    const playback = readPlayback(id);

    if (!playback) {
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
        active.delete(idCur);
      }
    }

    for (const effectCur of next.effects) {
      const { id } = effectCur;

      const mode = modeFor(effectCur, next.editor);
      const previous = active.get(id);
      const isNewVisit = previous?.visitId !== next.visitId;

      if (isNewVisit) {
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
    }
  };

  const clear = () => {
    presentation = undefined;
    preparingVisit = undefined;

    commands.clear();
    active.clear();
  };

  const forget = (id: string) => {
    commands.delete(id);
    active.delete(id);
  };

  return {
    prepare,
    present,
    start,
    cancel,
    clear,
    forget,
  };
};
