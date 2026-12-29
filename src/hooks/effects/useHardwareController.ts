import {
  useCallback,
  useContext,
  useMemo,
} from 'react';

import type { HardwarePlayback } from '@active-book/types';

import { HardwareEffectsContext } from '@controllers/hardwareEffects/context';

/** Capture an activation so delayed cleanup cannot stop a replacement with the same ID. */
export const useHardwarePlaybackLookup = () => {
  const registry = useContext(HardwareEffectsContext);

  return useCallback((id: string) => {
    return registry?.get(id);
  }, [registry]);
};

export const useHardwareController = (id: string): HardwarePlayback => {
  const readPlayback = useHardwarePlaybackLookup();

  return useMemo(() => ({
    play: () => readPlayback(id)?.play(),
    pause: () => {},
    stop: () => readPlayback(id)?.stop(),
  }), [id, readPlayback]);
};
