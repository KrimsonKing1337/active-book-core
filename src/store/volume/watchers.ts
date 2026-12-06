import type { PayloadAction } from '@reduxjs/toolkit';

import {
  call,
  put,
  select,
  takeLatest,
} from 'redux-saga/effects';

import type { AudioType, HowlInstances } from '@types';

import { selectors as audioSelectors } from '@store/effects/audio/audio/selectors';

import { setVideosVolume } from '@utils/volume/setVideosVolume';

import type { State } from './@types';

import { actions } from './slice';
import { selectors } from './selectors';

type AudioVolumeOptions = {
  type: AudioType;
  percent: number;
};

const applyAudioVolume = (instances: HowlInstances, options: AudioVolumeOptions) => {
  const { type, percent } = options;

  for (const instanceCur of Object.values(instances)) {
    if (instanceCur?.type === type) {
      instanceCur.volume(percent / 100);
    }
  }
};

function* updateAudioVolume(options: AudioVolumeOptions) {
  const instances: HowlInstances = yield select(audioSelectors.audioInstances);

  yield call(applyAudioVolume, instances, options);
}

function* updateVideosVolume(category: State['videos']) {
  const global: State['global'] = yield select(selectors.global);

  yield call(setVideosVolume, { global, category });
}

export function* watchSetAll(action: PayloadAction<State>) {
  const { payload } = action;

  const {
    global,
    bg,
    music,
    sfx,
    videos,
  } = payload;

  yield put(actions.setSfx(sfx));
  yield put(actions.setMusic(music));
  yield put(actions.setBg(bg));
  yield put(actions.setVideos(videos));

  // Обновляем категории, затем синхронизируем ресурсы с общей громкостью.
  yield put(actions.setGlobal(global));
}

export function* watchSetGlobal() {
  const volumeAll: State = yield select(selectors.all);

  const {
    sfx,
    bg,
    music,
    videos,
  } = volumeAll;

  // Read the registry again for each category, after updating the preceding one.
  yield* updateAudioVolume({ type: 'sfx', percent: sfx });
  yield* updateAudioVolume({ type: 'bg', percent: bg });
  yield* updateAudioVolume({ type: 'music', percent: music });

  yield* updateVideosVolume(videos);
}

export function* watchSetBg(action: PayloadAction<State['bg']>) {
  const { payload } = action;

  yield* updateAudioVolume({ type: 'bg', percent: payload });
}

export function* watchSetSfx(action: PayloadAction<State['sfx']>) {
  const { payload } = action;

  yield* updateAudioVolume({ type: 'sfx', percent: payload });
}

export function* watchSetMusic(action: PayloadAction<State['music']>) {
  const { payload } = action;

  yield* updateAudioVolume({ type: 'music', percent: payload });
}

export function* watchSetVideos(action: PayloadAction<State['videos']>) {
  const { payload } = action;

  yield* updateVideosVolume(payload);
}

export function* watchActions() {
  yield takeLatest(actions.setAll, watchSetAll);
  yield takeLatest(actions.setGlobal, watchSetGlobal);
  yield takeLatest(actions.setBg, watchSetBg);
  yield takeLatest(actions.setSfx, watchSetSfx);
  yield takeLatest(actions.setMusic, watchSetMusic);
  yield takeLatest(actions.setVideos, watchSetVideos);
}
