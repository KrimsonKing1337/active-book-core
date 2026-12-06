import { getMediaVolume } from '@utils/volume/getMediaVolume';

type VideoVolumeOptions = {
  global: number;
  category: number;
  muted?: boolean;
};

export const setVideosVolume = ({
  global,
  category,
  muted = document.hidden,
}: VideoVolumeOptions) => {
  const videos = document.querySelectorAll('video');

  const globalVolume = global / 100;
  let categoryVolume = category / 100;

  if (muted) {
    categoryVolume = 0;
  }

  for (const videoCur of videos) {
    const relativeVolumeStr = videoCur.getAttribute('data-relativeVolume');

    let relativeVolume = 100;

    if (relativeVolumeStr !== null && relativeVolumeStr.trim() !== '') {
      const parsedVolume = Number(relativeVolumeStr);

      if (!Number.isNaN(parsedVolume)) {
        relativeVolume = parsedVolume;
      }
    }

    videoCur.volume = getMediaVolume({
      global: globalVolume,
      category: categoryVolume,
      relative: relativeVolume / 100,
    });
  }
};
