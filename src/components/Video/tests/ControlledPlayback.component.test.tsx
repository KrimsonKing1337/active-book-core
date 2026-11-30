import { createRef } from 'react';

import { act, render } from '@testing-library/react';

import type { VisualPlayback } from '@active-book/types';

import { StoreProvider } from '@store';

import { Video } from '../Video';

import {
  deferred,
  installMedia,
  startMedia,
} from './media';

afterEach(() => jest.restoreAllMocks());

test('a late play event before the first command keeps controlled video stopped', () => {
  installMedia();
  const ref = createRef<VisualPlayback>();
  const { container } = render(
    <StoreProvider>
      <Video id="visual" src="first.webm" playbackRef={ref} />
    </StoreProvider>,
  );
  const video = container.querySelector('video')!;

  video.currentTime = 3;
  void startMedia(video);

  expect(video.paused).toBe(true);
  expect(video.currentTime).toBe(0);
});

test('stop before the first frame cancels an outstanding start and resets a late play event', async () => {
  const { play, load } = installMedia();
  const pending = deferred();
  play.mockReturnValueOnce(pending.promise);
  const ref = createRef<VisualPlayback>();
  const { container, unmount } = render(
    <StoreProvider>
      <Video id="visual" src="first.webm" playbackRef={ref} />
    </StoreProvider>,
  );
  const video = container.querySelector('video')!;
  const playback = ref.current!;
  expect(play).not.toHaveBeenCalled();

  const command = playback.play();
  playback.stop();
  video.currentTime = 3;
  void startMedia(video);
  pending.resolve();
  await command;
  expect(video.paused).toBe(true);
  expect(video.currentTime).toBe(0);

  await playback.play();
  expect(video.paused).toBe(false);
  unmount();
  await act(async () => {});
  expect(video.paused).toBe(true);
  expect(video.hasAttribute('src')).toBe(false);
  expect(load).toHaveBeenCalledTimes(1);
});

test('a denied request permits retry, and completion for a replaced source cannot halt the new source', async () => {
  const { play } = installMedia();
  play.mockRejectedValueOnce(new DOMException('Gesture required', 'NotAllowedError'));
  const pending = deferred();
  play.mockReturnValueOnce(pending.promise);
  const ref = createRef<VisualPlayback>();
  const view = (src: string) => (
    <StoreProvider>
      <Video id="visual" src={src} playbackRef={ref} />
    </StoreProvider>
  );
  const { container, rerender } = render(view('first.webm'));
  const video = container.querySelector('video')!;
  await ref.current?.play();
  expect(video.paused).toBe(true);
  const previous = ref.current!;
  const waiting = previous.play();
  rerender(view('second.webm'));
  await ref.current?.play();
  expect(video.paused).toBe(false);
  pending.resolve();
  await waiting;
  previous.stop();
  expect(video.paused).toBe(false);
  expect(play).toHaveBeenCalledTimes(3);
});
