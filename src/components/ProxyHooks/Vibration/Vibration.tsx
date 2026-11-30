import type { VibrationEffectOptions } from '@types';

import { useVibration } from '@hooks/effects/vibration';

export type VibrationProps = VibrationEffectOptions;

export const Vibration = (options: VibrationProps) => {
  useVibration(options);

  return null;
};
