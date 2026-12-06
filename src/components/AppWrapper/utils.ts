import { store } from '@store';

import { setVideosVolume } from '@utils/volume/setVideosVolume';

export const setMuteToAllVideos = (muted: boolean) => {
  const state = store.getState();
  const { global, videos } = state.volume;

  setVideosVolume({
    global,
    category: videos,
    muted,
  });
};
