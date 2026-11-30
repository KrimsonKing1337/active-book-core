import type { EffectAutoPlay } from '@active-book/types';

import { store } from '@store';
import { configActions, configSelectors } from '@store/config';
import { mainActions } from '@store/main';

import {
  openBook,
  present,
  sessionId,
  targetPage,
} from '@utils/effects/tests/hardwarePresentation';

import { observeHardwareActivation } from '../activation';
import type { HardwareRegistry } from '../context';

const id = 'pulse';
let observer: ReturnType<typeof observeHardwareActivation>;

const effect = (autoPlay: EffectAutoPlay, reader = true) => {
  const registry: HardwareRegistry = new Map();
  const signal = new AbortController();
  const play = jest.fn();
  const stop = jest.fn();
  const cancelPending = jest.fn();
  const description = {
    id,
    lifetime: {
      type: 'range',
      range: [{ from: 1, to: 1 }, { from: 3, to: 4 }],
    } as const,
    autoPlay,
    delay: 60,
    duration: 200,
  };

  observer = observeHardwareActivation({
    store,
    sessionId,
    id,
    readDescription: () => description,
    output: {
      play,
      stop,
      cancelPending,
      enabled: () => configSelectors.vibration(store.getState()),
      stopSignal: () => signal.signal,
    },
    registry,
    reader,
  });

  return {
    registry,
    signal,
    play,
    stop,
    cancelPending,
  };
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  store.dispatch(configActions.setVibration(true));
  openBook();
});

afterEach(() => {
  observer.dispose();
  store.dispatch(mainActions.closeBookSession(sessionId));
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test('onRangeEnter keeps its deadline across disjoint intervals and restarts after a revealed exit', () => {
  const {
    play,
    stop,
    registry,
  } = effect('onRangeEnter');

  present();
  jest.advanceTimersByTime(35);
  const first = registry.get(id);
  targetPage(3);
  jest.advanceTimersByTime(24);
  expect(play).not.toHaveBeenCalled();

  jest.advanceTimersByTime(1);
  expect(play).toHaveBeenCalledTimes(1);
  present();
  jest.advanceTimersByTime(500);
  targetPage(4);
  present();
  observer.reconcile();
  expect(registry.get(id)).toBe(first);
  expect(play).toHaveBeenCalledTimes(1);
  expect(stop).not.toHaveBeenCalled();

  targetPage(2);
  expect(stop).not.toHaveBeenCalled();
  present();
  expect(registry.has(id)).toBe(false);
  expect(stop).toHaveBeenCalledTimes(1);

  targetPage(1);
  present();
  jest.advanceTimersByTime(60);
  expect(play).toHaveBeenCalledTimes(2);
  expect(registry.get(id)).not.toBe(first);
});

test('an abandoned out-of-scope target cancels pending autoplay without ending the revealed activation', () => {
  const {
    play,
    stop,
    registry,
    cancelPending,
  } = effect('onRangeEnter');
  present();
  const first = registry.get(id);
  const previousCancels = cancelPending.mock.calls.length;
  targetPage(2);
  targetPage(3);
  present();
  jest.advanceTimersByTime(100);

  expect(play).not.toHaveBeenCalled();
  expect(cancelPending).toHaveBeenCalledTimes(previousCancels + 1);
  expect(stop).not.toHaveBeenCalled();
  expect(registry.get(id)).toBe(first);
});

test('onPageEnter cancels obsolete visits and stops the previous pulse only when the replacement is revealed', () => {
  const {
    play,
    stop,
    registry,
  } = effect('onPageEnter');
  present();
  jest.advanceTimersByTime(60);
  const first = registry.get(id);
  expect(play).toHaveBeenCalledTimes(1);

  targetPage(3);
  jest.advanceTimersByTime(100);
  targetPage(4);
  jest.advanceTimersByTime(100);
  expect(registry.get(id)).toBe(first);
  expect(stop).not.toHaveBeenCalled();
  expect(play).toHaveBeenCalledTimes(1);

  present();
  expect(stop).toHaveBeenCalledTimes(1);
  targetPage(1);
  present();
  jest.advanceTimersByTime(60);
  expect(play).toHaveBeenCalledTimes(2);
  expect(registry.get(id)).not.toBe(first);
});

test('manual play and stop consume the pending auto attempt and pause leaves it alone', () => {
  const {
    play,
    stop,
    registry,
  } = effect('onPageEnter');
  present();
  registry.get(id)?.pause();
  expect(jest.getTimerCount()).toBeGreaterThan(0);
  void registry.get(id)?.play();
  jest.advanceTimersByTime(100);
  expect(play).toHaveBeenCalledTimes(1);

  targetPage(3);
  present();
  registry.get(id)?.stop();
  jest.advanceTimersByTime(100);
  expect(stop).toHaveBeenCalledTimes(2);
  expect(play).toHaveBeenCalledTimes(1);

  targetPage(4);
  present();
  registry.get(id)?.pause();
  jest.advanceTimersByTime(60);
  expect(play).toHaveBeenCalledTimes(2);
});

test('re-enabling the physical device never restores an attempt masked during its delay', () => {
  const { play } = effect('onPageEnter');
  present();
  store.dispatch(configActions.setVibration(false));
  store.dispatch(configActions.setVibration(true));
  jest.advanceTimersByTime(60);
  expect(play).toHaveBeenLastCalledWith(expect.objectContaining({ allowPhysical: false }));

  targetPage(3);
  present();
  jest.advanceTimersByTime(60);
  expect(play).toHaveBeenLastCalledWith(expect.objectContaining({ allowPhysical: true }));
});

test('global stop clears delay and switching the book invalidates pending play and stale controllers', () => {
  const {
    play,
    registry,
    signal,
  } = effect('onPageEnter');
  present();
  const previous = registry.get(id);
  signal.abort();
  jest.advanceTimersByTime(100);
  expect(play).not.toHaveBeenCalled();

  targetPage(3);
  present();
  openBook('other-book');
  present();
  void previous?.play();
  jest.advanceTimersByTime(100);
  expect(play).not.toHaveBeenCalled();
  expect(registry.has(id)).toBe(false);
  store.dispatch(mainActions.closeBookSession('other-book'));
});

test('the editor allows manual playback without author autoplay', () => {
  const { play, registry } = effect('onRangeEnter', false);
  present();
  jest.advanceTimersByTime(100);
  expect(play).not.toHaveBeenCalled();

  void registry.get(id)?.play();
  expect(play).toHaveBeenCalledTimes(1);
});
