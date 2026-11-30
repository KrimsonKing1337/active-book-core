import type { Draft, PayloadAction } from '@reduxjs/toolkit';

import { createSlice } from '@reduxjs/toolkit';

import type { HowlInst } from '@types';

import type { RemoveAudioInstancePayload, State } from './@types';

export const initialState: State = {
  audioInstances: {},
};

// Асинхронное удаление старого звука не должно удалить его замену.
const unregisterAudioInstance = (state: Draft<State>, payload: RemoveAudioInstancePayload) => {
  const { id, instance } = payload;

  if (state.audioInstances[id] === instance) {
    delete state.audioInstances[id];
  }
};

const slice = createSlice({
  name: '@effects/audio',
  initialState,
  reducers: {
    setAudioInstance(state, action: PayloadAction<HowlInst>) {
      const instance = action.payload;

      if (!instance) {
        return;
      }

      const hasPrevious = Object.hasOwn(state.audioInstances, instance.id);

      if (hasPrevious) {
        const previousInstance = state.audioInstances[instance.id];

        if (previousInstance && previousInstance !== instance) {
          throw new Error(`Audio ID "${instance.id}" is already registered`);
        }
      }

      state.audioInstances[instance.id] = instance;
    },

    replaceAudioInstance(
      state,
      action: PayloadAction<{
        previous: NonNullable<HowlInst>;
        instance: NonNullable<HowlInst>
      }>,
    ) {
      const { previous, instance } = action.payload;
      const { id } = instance;

      if (state.audioInstances[id] !== previous) {
        throw new Error(`Cannot replace audio ID "${id}" without owning its current instance`);
      }

      state.audioInstances[id] = instance;
    },

    removeAudioInstance(state, action: PayloadAction<RemoveAudioInstancePayload>) {
      unregisterAudioInstance(state, action.payload);
    },

    unregisterAudioInstance(state, action: PayloadAction<RemoveAudioInstancePayload>) {
      unregisterAudioInstance(state, action.payload);
    },
  },
});

export const { actions, reducer } = slice;
