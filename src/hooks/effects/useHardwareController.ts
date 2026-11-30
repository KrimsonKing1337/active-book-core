import {
  useContext,
  useMemo,
} from 'react';

import type { HardwarePlayback } from '@active-book/types';

import { HardwareEffectsContext } from '@controllers/hardwareEffects/context';

export const useHardwareController = (id: string): HardwarePlayback => {
  const registry = useContext(HardwareEffectsContext);

  return useMemo(() => ({
    play: () => registry?.get(id)?.play(),
    pause: () => {},
    stop: () => registry?.get(id)?.stop(),
  }), [registry, id]);
};
