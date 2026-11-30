import type { HowlInst, HowlInstances } from '@types';

export interface State {
  audioInstances: HowlInstances;
}

export type RemoveAudioInstancePayload = {
  id: string;
  instance: NonNullable<HowlInst>;
};

export type ReplaceAudioInstancePayload = {
  previous: NonNullable<HowlInst>;
  instance: NonNullable<HowlInst>;
};
