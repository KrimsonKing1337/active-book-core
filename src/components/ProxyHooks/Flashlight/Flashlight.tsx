import type { FlashlightEffectOptions } from '@types';

import { useFlashlight } from '@hooks/effects/flashlight';

export type FlashlightProps = FlashlightEffectOptions;

export const Flashlight = (options: FlashlightProps) => {
  useFlashlight(options);

  return null;
};
