import type { HardwareEffect } from '@active-book/types';

import { Flashlight } from '@components/ProxyHooks/Flashlight';
import { Vibration } from '@components/ProxyHooks/Vibration';

export const BookHardwareEffects = ({ effects }: {
  effects?: readonly HardwareEffect[]
}) => {
  return effects?.map((effect) => {
    if (effect.type === 'vibration') {
      return <Vibration key={effect.id} {...effect} />;
    }

    return <Flashlight key={effect.id} {...effect} />;
  });
};
