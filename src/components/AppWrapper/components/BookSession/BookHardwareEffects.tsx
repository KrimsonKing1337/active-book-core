import type { HardwareEffect } from '@active-book/types';

import { Flashlight, Vibration } from '@components/ProxyHooks';

export type BookHardwareEffectsProps = {
  effects?: readonly HardwareEffect[];
};

export const BookHardwareEffects = ({ effects = [] }: BookHardwareEffectsProps) => {
  return effects.map((effectCur) => {
    if (effectCur.type === 'vibration') {
      return (
        <Vibration key={effectCur.id} {...effectCur} />
      );
    }

    return (
      <Flashlight key={effectCur.id} {...effectCur} />
    );
  });
};
