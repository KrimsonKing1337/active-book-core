import { StrictMode, use } from 'react';

import { createRoot } from 'react-dom/client';

import type { HardwareEffect } from '@active-book/types';

import { StoreProvider, store } from '@store';
import { configActions } from '@store/config';
import { mainActions } from '@store/main';

import { useHardwareController, useVibration } from '@hooks/effects';

import { AppModeContext } from '@components/App/AppModeContext';
import { AppWrapper } from '@components';

import { configureNativeHardware } from '@utils/effects/nativeHardware';

import '@active-book/common/styles';
import '../../src/styles/styles.scss';

const gate = <Value,>() => {
  let release: (value: Value) => void = () => {};
  const promise = new Promise<Value>((resolve) => {
    release = resolve;
  });

  return { promise, release: (value: Value) => release(value) };
};

const first = gate<void>();
const second = gate<void>();
const camera = gate<boolean>();
const writes: string[] = [];

configureNativeHardware({
  vibration: {
    vibrate: (duration) => {
      writes.push(`motor:${duration}`);

      return true;
    },
  },
  flashlight: {
    isAvailable: () => {
      writes.push('camera:request');

      return camera.promise;
    },
    setEnabled: (enabled) => {
      writes.push(`torch:${enabled}`);

      return true;
    },
  },
});

const Controls = () => {
  const light = useHardwareController('light');
  const { vibrationOn, vibrationOff } = useVibration();

  return (
    <aside>
      <button onClick={() => void light.play()}>
        Test torch
      </button>

      <button onClick={light.stop}>
        Stop torch
      </button>

      <button onClick={() => vibrationOn(800)}>
        Test motor
      </button>

      <button onClick={vibrationOff}>
        Stop motor
      </button>
    </aside>
  );
};

const PreparedPage = ({ loading, name }: {
  loading: Promise<void>;
  name: string
}) => {
  use(loading);

  return (
    <p>
      {name}
    </p>
  );
};

const effects: HardwareEffect[] = [
  {
    type: 'flashlight',
    id: 'light',
    lifetime: { type: 'range', range: [{ from: 1, to: 2 }] },
    autoPlay: 'onRangeEnter',
    duration: 8_000,
    withFrameShadow: true,
  },
  {
    type: 'vibration',
    id: 'motor',
    lifetime: { type: 'range', range: [{ from: 1, to: 2 }] },
    autoPlay: 'onPageEnter',
    duration: 100,
  },
];

Object.assign(window, {
  hardwarePlayback: {
    writes,
    visit: () => store.getState().main.visit,
    navigate: (page: number) => store.dispatch(mainActions.setPage(page)),
    releaseFirst: () => first.release(),
    releaseSecond: () => second.release(),
    grantCamera: () => camera.release(true),
    disableDevices: () => {
      store.dispatch(configActions.setFlashlight(false));
      store.dispatch(configActions.setVibration(false));
    },
    enableDevices: () => {
      store.dispatch(configActions.setFlashlight(true));
      store.dispatch(configActions.setVibration(true));
    },
  },
});

let mode: 'reader' | 'editor' = 'reader';

if (location.search === '?editor') {
  mode = 'editor';
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppModeContext value={mode}>
      <StoreProvider>
        <AppWrapper
          initialPageId="first"
          config={{
            id: 'hardware-playback',
            pages: 3,
            defaultTheme: 'dark',
          }}
          hardwareEffects={effects}
          tableOfContents={[]}
          storyPages={[
            { id: 'first', content: <PreparedPage loading={first.promise} name="First" /> },
            { id: 'second', content: <PreparedPage loading={second.promise} name="Second" /> },
            {
              id: 'outside',
              content: (
                <p>
                  Outside
                </p>
              ),
            },
          ]}
          editorTools={<Controls />}
        />
      </StoreProvider>
    </AppModeContext>
  </StrictMode>,
);
