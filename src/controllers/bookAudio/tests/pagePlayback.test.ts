import { Howl } from 'howler';

import type { AudioEffect } from '@active-book/types';

import { store } from '@store';

import { audioEffectsActions } from '@store/effects/audio/audio';
import { mainActions } from '@store/main';
import { volumeActions } from '@store/volume';

import { emit, listenerCount } from '@utils/effects/audio/tests/howlerFixture';

import {
  advance,
  get,
  navigate,
  owner,
  present,
  range,
  trigger,
  visit,
} from './fixtures';


const id = 'per-page';

const pageAudio = (options?: Partial<AudioEffect<number>>) => range(id, {
  autoPlay: 'onPageEnter',
  ...options,
});

const published = () => store.getState().audioEffects.audioInstances[id];

const lastLoadedHowl = () => {
  const howl = jest.mocked(Howl.prototype.load).mock.contexts.at(-1);

  if (!(howl instanceof Howl)) {
    throw new Error('No prepared Howl');
  }

  return howl;
};

const acceptPlayback = (howl: Howl) => {
  const { value: soundId } = jest.mocked(Howl.prototype.play).mock.results.at(-1) ?? {};

  if (typeof soundId !== 'number') {
    throw new Error('Missing sound ID');
  }

  emit(howl, { name: 'play', id: soundId });

  return advance(1);
};

test.each([undefined, 'never'] as const)('manual-only playback with autoPlay=%s', async (autoPlay) => {
  owner.configure([pageAudio({ autoPlay })], true);
  const audio = get(id);
  present();
  await advance(200);
  expect(audio.playing()).toBe(false);
  await audio.play();
  expect(audio.playing()).toBe(true);
  navigate(2);
  present();
  expect(get(id)).toBe(audio);
});

test('range autoplay and its original delay survive a direct jump between disjoint ranges', async () => {
  const lifetime = { type: 'range', range: [{ from: 1, to: 1 }, { from: 3, to: 3 }] } as const;
  owner.configure([
    pageAudio({
      lifetime,
      autoPlay: 'onRangeEnter',
      delay: 100,
    }),
  ], true);
  const audio = get(id);
  present();
  await advance(80);

  navigate(3);
  expect(get(id)).toBe(audio);
  await advance(20);
  expect(audio.playing()).toBe(true);
  present();
  expect(get(id)).toBe(audio);
  expect(Howl.prototype.play).toHaveBeenCalledTimes(1);
});

test('prepares unpublished Howls by visit and a cancelled visit releases its resource', async () => {
  const state = jest.mocked(Howl.prototype.state);
  state.mockReturnValueOnce('loading');
  owner.configure([pageAudio()], true);
  const first = lastLoadedHowl();

  expect(published()).toBeUndefined();
  expect(Object.keys(visit().pendingResources)).toHaveLength(1);
  present();
  expect(visit().presentedAt).toBeNull();
  expect(first.playing()).toBe(false);
  await trigger(first, 'load');
  present();
  expect(get(id).howlInst).toBe(first);
  await acceptPlayback(first);

  state.mockReturnValueOnce('loading');
  navigate(2);
  const aborted = lastLoadedHowl();
  expect(aborted).not.toBe(first);
  expect(Object.keys(visit().pendingResources)).toHaveLength(1);
  expect(get(id).howlInst).toBe(first);
  expect(first.playing()).toBe(true);
  expect(aborted.playing()).toBe(false);

  navigate(1);
  const returned = lastLoadedHowl();
  expect(returned).not.toBe(first);
  expect(returned).not.toBe(aborted);
  expect(listenerCount(aborted, 'load')).toBe(0);
  expect(listenerCount(aborted, 'unlock')).toBe(0);
  expect(aborted.state()).toBe('unloaded');
  expect(get(id).howlInst).toBe(first);
  await trigger(aborted, 'load');
  await trigger(aborted, 'unlock');
  expect(Howl.prototype.play).toHaveBeenCalledTimes(1);

  const observed: unknown[] = [];
  const unsubscribe = store.subscribe(() => observed.push(published()));
  present();
  unsubscribe();
  const audio = get(id);

  expect(audio.howlInst).toBe(returned);
  expect(observed).not.toContain(undefined);
  expect(first.state()).toBe('unloaded');
  expect(audio.playing()).toBe(true);
  await acceptPlayback(returned);
  present();
  await trigger(returned, 'unlock');
  expect(get(id)).toBe(audio);
  expect(Howl.prototype.play).toHaveBeenCalledTimes(2);
});

test('load failure settles preparation and still publishes the current instance at reveal', async () => {
  jest.mocked(Howl.prototype.state).mockReturnValueOnce('loading');
  owner.configure([pageAudio()], true);
  const failed = lastLoadedHowl();
  await trigger(failed, 'loaderror');

  expect(visit().failedResources).toBe(1);
  expect(published()).toBeUndefined();
  present();
  expect(get(id).howlInst).toBe(failed);
  expect(get(id).loadOutcome).toBe('failed');
  expect(Howl.prototype.play).not.toHaveBeenCalled();
});

test('removing the current audio also releases its prepared replacement for that visit', async () => {
  owner.configure([pageAudio()], true);
  present();
  const first = get(id);
  await acceptPlayback(first.howlInst);

  jest.mocked(Howl.prototype.state).mockReturnValueOnce('loading');
  navigate(2);
  const pending = lastLoadedHowl();
  expect(Object.keys(visit().pendingResources)).toHaveLength(1);
  store.dispatch(audioEffectsActions.removeAudioInstance({ id, instance: first }));

  expect(first.isUnloading).toBe(true);
  expect(pending.state()).toBe('unloaded');
  expect(Object.keys(visit().pendingResources)).toHaveLength(0);
  present();
  expect(published()).toBeUndefined();
  navigate(3);
  present();
  expect(get(id)).not.toBe(first);
});

test('keeps the old stopBy while loading and applies fresh author and mixer levels on promotion', async () => {
  const originalVolume = store.getState().volume;

  try {
    store.dispatch(volumeActions.setGlobal(100));
    store.dispatch(volumeActions.setSfx(100));
    owner.configure([pageAudio({ stopBy: 300, relativeVolume: 80 })], true);
    present();
    const first = get(id);
    await acceptPlayback(first.howlInst);
    first.setRelativeVolume(180);
    await advance(99);

    jest.mocked(Howl.prototype.state).mockReturnValueOnce('loading');
    navigate(2);
    const second = lastLoadedHowl();
    store.dispatch(volumeActions.setGlobal(50));
    store.dispatch(volumeActions.setSfx(40));

    await advance(199);
    expect(first.playing()).toBe(true);
    await advance(1);
    expect(first.playing()).toBe(false);
    expect(get(id)).toBe(first);

    await trigger(second, 'load');
    present();
    expect(get(id).relativeVolume).toBe(80);
    expect(second.volume()).toBeCloseTo(0.16);
    expect(second.playing()).toBe(true);
    await advance(300);
    expect(second.playing()).toBe(false);
  } finally {
    store.dispatch(volumeActions.setAll(originalVolume));
  }
});

test('A → B → C cancels B and waits for A, even after C’s delay elapses', async () => {
  owner.configure([
    pageAudio({
      delay: 200,
      fadeOut: true,
      waitTillTheEnd: true,
    }),
  ], true);
  present();
  const first = get(id);
  await advance(200);
  await acceptPlayback(first.howlInst);
  const waitForEnd = jest.spyOn(first, 'finishCurrentPlayback');

  navigate(2);
  present();
  const second = get(id);
  const secondPlay = jest.spyOn(second, 'requestPlayback');
  const firstFade = first.pendingFadeOut;
  expect(firstFade).toBeTruthy();
  expect(waitForEnd).not.toHaveBeenCalled();
  await advance(300);

  navigate(3);
  present();
  const third = get(id);
  expect(second.isUnloading).toBe(true);
  expect(secondPlay).not.toHaveBeenCalled();
  expect(first.playing()).toBe(true);
  expect(third.playing()).toBe(false);

  await advance(699);
  expect(first.playing()).toBe(true);
  expect(third.playing()).toBe(false);
  await advance(1);
  expect(first.playing()).toBe(false);
  expect(first.isUnloading).toBe(true);
  expect(third.playing()).toBe(true);
  expect(get(id)).toBe(third);
  expect(Howl.prototype.play).toHaveBeenCalledTimes(2);

  store.dispatch(audioEffectsActions.removeAudioInstance({ id, instance: first }));
  expect(get(id)).toBe(third);
});

test('does not restart a page effect if its deadline expires before the predecessor fades', async () => {
  owner.configure([
    pageAudio({
      delay: 50,
      stopBy: 300,
      fadeOut: true,
    }),
  ], true);
  present();
  const first = get(id);
  await advance(50);
  await acceptPlayback(first.howlInst);

  navigate(2);
  present();
  const second = get(id);
  const automatic = jest.spyOn(second, 'requestPlayback');
  await advance(1000);
  expect(first.playing()).toBe(false);
  expect(second.playing()).toBe(false);
  expect(automatic).not.toHaveBeenCalled();

  await second.play();
  await acceptPlayback(second.howlInst);
  await advance(300);
  expect(second.playing()).toBe(true);
});

test('keeps the exit voice during waitTillTheEnd and creates a fresh instance on reentry', async () => {
  owner.configure([pageAudio({ waitTillTheEnd: true, loop: true })], true);
  present();
  const first = get(id);
  await acceptPlayback(first.howlInst);
  const finish = jest.spyOn(first, 'finishCurrentPlayback');

  navigate(4);
  expect(get(id)).toBe(first);
  expect(first.playing()).toBe(true);
  present();
  expect(published()).toBeUndefined();
  expect(finish).toHaveBeenCalledTimes(1);

  navigate(3);
  present();
  const second = get(id);
  expect(second).not.toBe(first);
  expect(first.playing()).toBe(true);
  expect(second.playing()).toBe(false);

  first.howlInst.stop();
  await trigger(first.howlInst, 'end');
  expect(first.isUnloading).toBe(true);
  expect(second.playing()).toBe(true);
});

test('manual play keeps its fade argument and interrupts only the predecessor with the same ID', async () => {
  const page = pageAudio({ delay: 200, fadeOut: true });
  owner.configure([page, range('parallel', { src: page.src })], true);
  present();
  const first = get(id);
  await advance(200);
  await acceptPlayback(first.howlInst);
  const parallel = get('parallel');
  await parallel.play();

  navigate(2);
  expect(get(id)).toBe(first);
  present();
  const second = get(id);
  const autoplay = jest.spyOn(second, 'requestPlayback');
  expect(first.isFading).toBe(true);

  const manual = second.play(true);
  const fadeIn = jest.spyOn(second, 'fadeIn');
  expect(first.isUnloading).toBe(true);
  expect(first.playing()).toBe(false);
  expect(second.playing()).toBe(true);
  expect(parallel.playing()).toBe(true);

  await acceptPlayback(second.howlInst);
  expect(fadeIn).toHaveBeenCalledTimes(1);
  await advance(1000);
  await manual;
  expect(autoplay).not.toHaveBeenCalled();
});

const haltCommands = ['pause', 'stop'] as const;

test.each(haltCommands)('manual %s cancels autoplay and lets the predecessor fade', async (command) => {
  owner.configure([pageAudio({ fadeOut: true })], true);
  present();
  const first = get(id);
  await acceptPlayback(first.howlInst);
  navigate(2);
  present();
  const second = get(id);
  await second[command]();
  expect(first.playing()).toBe(true);
  await advance(1000);
  expect(first.isUnloading).toBe(true);
  expect(second.playing()).toBe(false);
});

test('queued play and unlock from the previous visit cannot affect the next, and close drains resources', async () => {
  jest.mocked(Howl.prototype.play).mockReturnValueOnce(42);
  owner.configure([pageAudio({ stopBy: 300 })], true);
  present();
  const first = get(id);
  const played = jest.fn();
  first.onPlay = played;
  emit(first.howlInst, { name: 'play', id: 42 });
  emit(first.howlInst, 'unlock');

  navigate(2);
  store.dispatch(mainActions.setIsAudioUnlocked(false));
  await advance(1);
  expect(played).not.toHaveBeenCalled();
  expect(Howl.prototype.play).toHaveBeenCalledTimes(1);

  present();
  const second = get(id);
  expect(first.isUnloading).toBe(true);
  expect(second.playing()).toBe(false);
  store.dispatch(mainActions.setIsAudioUnlocked(true));
  expect(second.playing()).toBe(true);

  jest.mocked(Howl.prototype.state).mockReturnValueOnce('loading');
  navigate(3);
  const pending = lastLoadedHowl();
  owner.close();
  await advance(1000);
  expect(published()).toBeUndefined();
  expect(second.playing()).toBe(false);
  expect(pending.state()).toBe('unloaded');
  expect(listenerCount(pending, 'load')).toBe(0);
  expect(listenerCount(pending, 'unlock')).toBe(0);
  expect(Object.keys(visit().pendingResources)).toHaveLength(0);
  expect(jest.getTimerCount()).toBe(0);
});
