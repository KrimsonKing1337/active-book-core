import type { PayloadAction } from '@reduxjs/toolkit';
import { select, takeEvery } from 'redux-saga/effects';

import type { HowlInstances } from '@types';

import type { SubscribeMixerVolume } from '@store/volume/@types';

import { removeOwnedAudio } from '@controllers/bookAudio/ownedAudio';

import { unloadAudio } from '@utils/effects/audio/unloadAudio';

import { actions } from './slice';
import { selectors } from './selectors';

import type { RemoveAudioInstancePayload } from './@types';

type AudioInstance = RemoveAudioInstancePayload['instance'];

export const unloadRemovedAudio = async (
  instance: AudioInstance,
  subscribeMixerVolume: SubscribeMixerVolume,
) => {
  const unsubscribe = subscribeMixerVolume((current, previous) => {
    const { type } = instance;

    if (previous.global !== current.global || previous[type] !== current[type]) {
      instance.volume(current[type] / 100);
    }
  });

  try {
    await unloadAudio(instance);
  } finally {
    unsubscribe();
  }
};

export function* watchRemoveAudioInstance(
  subscribeMixerVolume: SubscribeMixerVolume,
  action: PayloadAction<RemoveAudioInstancePayload>,
) {
  const { id, instance } = action.payload;

  const audioInstances: HowlInstances = yield select(selectors.audioInstances);

  // Если тот же экземпляр снова зарегистрировали, выгружать его нельзя.
  if (audioInstances[id] === instance) {
    return;
  }

  const removeOwned = removeOwnedAudio.get(instance);

  if (removeOwned) {
    removeOwned();

    return;
  }

  if (!instance.isUnloading) {
    // Once removed, the normal mixer no longer reaches the still-audible Howl.
    void unloadRemovedAudio(instance, subscribeMixerVolume);
  }
}

export function* watchActions(subscribeMixerVolume: SubscribeMixerVolume) {
  const removeInstance = watchRemoveAudioInstance.bind(null, subscribeMixerVolume);

  yield takeEvery(actions.removeAudioInstance, removeInstance);
}
