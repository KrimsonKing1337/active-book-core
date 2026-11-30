import type { VisualEffectController, VisualPlayback } from '@active-book/types';

export type AttachVisualController = {
  id: string;
  readPlayback: () => VisualPlayback | null;
  expectsPlayback?: boolean;
};

export type VisualControllersOptions = {
  remove: (id: string) => void;
  beforeCommand?: (id: string) => void;
};

type PlaybackCall = {
  id: string;
  playback: VisualPlayback;
  isCurrent: () => boolean;
};

export const callVisualPlayback = ({
  id,
  playback,
  isCurrent,
}: PlaybackCall, command: keyof VisualPlayback) => {
  const report = (error: unknown) => {
    if (isCurrent()) {
      console.warn(`Visual effect "${id}" could not ${command}`, error);
    }
  };

  try {
    return playback[command]()?.catch(report);
  } catch (error) {
    report(error);
  }
};

type Controller = {
  controller: VisualEffectController;
  readPlayback: () => VisualPlayback | null
};

/** Per-activation handles. No renderer resources or callbacks enter the serialized snapshot. */
export const createVisualControllers = ({ remove, beforeCommand }: VisualControllersOptions) => {
  const controllers = new Map<string, Controller>();

  const invalidate = (id: string) => {
    controllers.delete(id);
  };

  const attach = ({
    id,
    readPlayback,
    expectsPlayback,
  }: AttachVisualController) => {
    if (controllers.has(id)) {
      throw new Error(`Visual effect already has an active renderer: ${id}`);
    }

    const isCurrent = () => {
      return controllers.get(id)?.controller === controller;
    };

    const controller: VisualEffectController = {
      destroy: () => {
        if (isCurrent()) {
          invalidate(id);
          remove(id);
        }
      },

      get playback() {
        const playback = readPlayback();
        const hasPlayback = !!playback || expectsPlayback;

        if (!isCurrent() || !hasPlayback) {
          return undefined;
        }

        const ownsPlayback = () => {
          return isCurrent() && readPlayback() === playback;
        };

        const call = (command: keyof VisualPlayback) => {
          if (!ownsPlayback()) {
            return;
          }

          beforeCommand?.(id);

          if (playback) {
            const options = {
              id,
              playback,
              isCurrent: ownsPlayback,
            };

            return callVisualPlayback(options, command);
          }
        };

        return {
          play: () => call('play'),
          pause: () => {
            void call('pause');
          },
          stop: () => {
            void call('stop');
          },
        };
      },
    };

    controllers.set(id, { controller, readPlayback });

    return () => {
      if (isCurrent()) {
        invalidate(id);
      }
    };
  };

  const get = (id: string) => {
    return controllers.get(id)?.controller;
  };

  const readPlayback = (id: string) => {
    return controllers.get(id)?.readPlayback() ?? null;
  };

  const clear = () => controllers.clear();

  return {
    attach,
    invalidate,
    get,
    readPlayback,
    clear,
  };
};
