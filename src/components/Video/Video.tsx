import {
  type Ref,
  type RefObject,
  useContext,
  useLayoutEffect,
  useRef,
} from 'react';

import type { VisualPlayback } from '@active-book/types';

import { useSelector } from '@store';
import { volumeSelectors } from '@store/volume';

import { useMediaReadiness } from '@hooks/pagePresentation/useMediaReadiness';

import { BookPresentationContext } from '@hooks/pagePresentation/context';

import { getMediaVolume } from '@utils/volume/getMediaVolume';

import { VideoPlaybackContext } from './context';
import { useVideoPlayback, useVideoTime } from './hooks';
import { useControlledVideoPlayback } from './hooks/controlledPlayback';

type VideoProps = React.VideoHTMLAttributes<HTMLVideoElement> & {
  id: string;
  className?: string;
  src: string;
  relativeVolume?: number;
  preserveTime?: boolean;
  elementRef?: RefObject<HTMLVideoElement | null>;
  playbackRef?: Ref<VisualPlayback>;

  onCanPlay?: () => void;
  onError?: () => void;
};

export const Video = ({
  id,
  className = '',
  src,
  relativeVolume = 100,
  muted = true,
  autoPlay = true,
  preserveTime = true,
  preload = 'auto',
  elementRef,
  playbackRef,

  onCanPlay,
  onError,
  ...etc
}: VideoProps) => {
  const playbackOwner = useContext(VideoPlaybackContext);
  const bookSession = useContext(BookPresentationContext);

  const { videos: videosVolume, global: globalVolume } = useSelector(volumeSelectors.all);

  const ownRef = useRef<HTMLVideoElement>(null);
  const ref = elementRef ?? ownRef;

  // Preload enough data to settle the page resource without starting playback.
  const preparesPage = bookSession !== null && playbackOwner === null;
  let preloadMode = preload;
  let mediaReadinessSource;

  if (preparesPage) {
    preloadMode = 'auto';
    mediaReadinessSource = src;
  }

  useMediaReadiness(ref, mediaReadinessSource);

  const externallyControlled = playbackRef != null;

  useLayoutEffect(() => {
    const element = ref.current;

    if (!element) {
      return;
    }

    let volume = getMediaVolume({
      global: globalVolume / 100,
      category: videosVolume / 100,
      relative: relativeVolume / 100,
    });

    if (document.hidden) {
      volume = 0;
    }

    element.volume = volume;

    const relativeValueAttr = relativeVolume.toString();

    element.setAttribute('data-relativeVolume', relativeValueAttr);
  }, [
    videosVolume,
    globalVolume,
    relativeVolume,
    ref,
  ]);

  const shouldPreserveTime = preserveTime && playbackOwner === null;

  useVideoTime(ref, {
    id,
    src,
    preserveTime: shouldPreserveTime,
  });

  const isManaged = useVideoPlayback(ref, {
    id,
    src,
    autoPlay,
    preserveTime,
    externallyControlled,
  });

  useControlledVideoPlayback(ref, {
    source: src,
    controller: playbackRef,
  });

  const shouldAutoPlay = autoPlay && !isManaged && !externallyControlled;

  return (
    <video
      ref={ref}
      data-id={id}
      data-autoplay={shouldAutoPlay}
      data-video-managed={isManaged}
      className={className}
      src={src}
      preload={preloadMode}
      poster="./assets/img/poster-default.png"
      muted={muted}
      onCanPlay={onCanPlay}
      onError={onError}
      {...etc}
    />
  );
};
