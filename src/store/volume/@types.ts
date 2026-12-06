export interface State {
  global: number;
  music: number;
  sfx: number;
  bg: number;
  videos: number;
}

export type SubscribeMixerVolume = (listener: (current: State, previous: State) => void) => () => void;
