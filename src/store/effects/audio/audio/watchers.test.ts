import { store } from '@store';
import { volumeActions } from '@store/volume';
import { initialState } from '@store/volume/slice';

import type { HowlWrapper } from '@utils/effects/audio/HowlWrapper';
import { installHowlerFixture } from '@utils/effects/audio/tests/howlerFixture';

import { actions } from './slice';
import { unloadRemovedAudio } from './watchers';

let fixture: ReturnType<typeof installHowlerFixture>;

beforeEach(() => {
  fixture = installHowlerFixture();
  store.dispatch(volumeActions.setAll(initialState));
});

afterEach(() => fixture.restore());

const holdUnload = (instance: HowlWrapper) => {
  let finish!: () => void;
  const completion = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const unload = jest.spyOn(instance, 'unload').mockReturnValue(completion);

  return {
    completion,
    finish,
    unload,
  };
};

test('removed audio follows its mixer until each independent unload completes', async () => {
  const first = fixture.create({ id: 'sfx', type: 'sfx' });
  const second = fixture.create({ id: 'music', type: 'music' });
  store.dispatch(actions.setAudioInstance(first));
  store.dispatch(actions.setAudioInstance(second));

  const firstUnload = holdUnload(first);
  const secondUnload = holdUnload(second);
  const firstVolume = jest.spyOn(first, 'volume');
  const secondVolume = jest.spyOn(second, 'volume');
  firstUnload.unload.mockImplementationOnce(() => {
    store.dispatch(volumeActions.setGlobal(75));

    return firstUnload.completion;
  });

  try {
    store.dispatch(actions.removeAudioInstance({ id: first.id, instance: first }));
    expect(store.getState().audioEffects.audioInstances[first.id]).toBeUndefined();
    expect(firstVolume).toHaveBeenCalledWith(1);

    store.dispatch(actions.removeAudioInstance({ id: second.id, instance: second }));
    expect(store.getState().audioEffects.audioInstances[second.id]).toBeUndefined();
    firstVolume.mockClear();
    secondVolume.mockClear();

    store.dispatch(volumeActions.setVideos(55));
    expect(firstVolume).not.toHaveBeenCalled();
    expect(secondVolume).not.toHaveBeenCalled();

    store.dispatch(volumeActions.setSfx(50));
    expect(firstVolume).toHaveBeenCalledWith(0.5);
    expect(secondVolume).not.toHaveBeenCalled();
    store.dispatch(volumeActions.setMusic(40));
    expect(secondVolume).toHaveBeenCalledWith(0.4);
    store.dispatch(volumeActions.setGlobal(25));
    expect(firstVolume).toHaveBeenCalledTimes(2);
    expect(secondVolume).toHaveBeenCalledTimes(2);

    firstUnload.finish();
    await jest.advanceTimersByTimeAsync(0);
    store.dispatch(volumeActions.setGlobal(50));
    expect(firstVolume).toHaveBeenCalledTimes(2);
    expect(secondVolume).toHaveBeenCalledTimes(3);

    secondUnload.finish();
    await jest.advanceTimersByTimeAsync(0);
    store.dispatch(volumeActions.setMusic(35));
    expect(secondVolume).toHaveBeenCalledTimes(3);
  } finally {
    firstUnload.finish();
    secondUnload.finish();
    await jest.advanceTimersByTimeAsync(0);
  }
});

test('a failed unload releases its mixer subscription', async () => {
  const instance = fixture.create();
  const failure = new Error('Unload failed');
  jest.spyOn(instance, 'unload').mockRejectedValue(failure);
  const unsubscribe = jest.fn();
  const subscribeMixerVolume = jest.fn(() => unsubscribe);

  await expect(unloadRemovedAudio(instance, subscribeMixerVolume)).rejects.toBe(failure);

  expect(subscribeMixerVolume).toHaveBeenCalledTimes(1);
  expect(unsubscribe).toHaveBeenCalledTimes(1);
});
