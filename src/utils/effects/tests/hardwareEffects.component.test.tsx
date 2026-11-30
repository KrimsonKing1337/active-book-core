import {
  StrictMode,
  type PropsWithChildren,
} from 'react';

import { act, renderHook } from '@testing-library/react';

import { StoreProvider, store } from '@store';
import { mainActions } from '@store/main';

import { useVibration } from '@hooks/effects/vibration';

import { useVisibilityChangeHandler } from '@components/AppWrapper/hooks';

import {
  createFlashlightClient,
  startFlashlight,
  stopAllFlashlight,
} from '../flashlight';
import {
  createVibrationClient,
  startVibration,
  stopAllVibration,
} from '../vibration';

import { createHardwareFixture } from './deviceFixture';

jest.mock('../nativeHardware', () => ({
  getNativeHardware: jest.fn(),
}));

const wrapper = ({ children }: PropsWithChildren) => (
  <StrictMode>
    <StoreProvider>
      {children}
    </StoreProvider>
  </StrictMode>
);

test('StrictMode launches one declarative pulse and its unmount leaves a newer imperative pulse alone', async () => {
  jest.useFakeTimers();
  const { vibrate } = createHardwareFixture('web');
  const hidden = jest.spyOn(document, 'hidden', 'get').mockReturnValue(false);

  try {
    store.dispatch(mainActions.setIsVibrationAvailable(true));
    store.dispatch(mainActions.setStoryPages(['one']));
    store.dispatch(mainActions.setPage(1));

    const declarative = renderHook(() => useVibration({
      id: 'scripted-pulse',
      page: 1,
      playOnLoad: true,
      delay: 10,
      duration: 30,
    }), { wrapper });

    await act(() => jest.advanceTimersByTimeAsync(10));

    const imperative = renderHook(() => useVibration(), { wrapper });

    await act(async () => {
      imperative.result.current.vibrationOn(80);
    });

    declarative.unmount();
    await act(() => jest.advanceTimersByTimeAsync(0));

    expect(vibrate.mock.calls).toEqual([[30], [80]]);

    imperative.unmount();
    await act(() => jest.advanceTimersByTimeAsync(0));

    expect(vibrate).toHaveBeenLastCalledWith(0);
  } finally {
    await stopAllVibration();
    hidden.mockRestore();
    jest.useRealTimers();
  }
});

test('hiding the document stops both devices and showing it does not replay a pending pulse', async () => {
  const { setEnabled, vibrate } = createHardwareFixture('native');
  const hidden = jest.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  const app = renderHook(useVisibilityChangeHandler);
  const canStart = () => true;

  try {
    await startFlashlight(createFlashlightClient().prepare(), { duration: undefined, canStart });
    await startVibration(createVibrationClient().prepare(), { duration: 100, canStart });

    const pending = createFlashlightClient().prepare();
    hidden.mockReturnValue(true);

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    hidden.mockReturnValue(false);

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    const started = await startFlashlight(pending, { duration: undefined, canStart });

    expect(started).toBe(false);
    expect(setEnabled.mock.calls).toEqual([[true], [false]]);
    expect(vibrate.mock.calls).toEqual([[100], [0]]);
  } finally {
    app.unmount();
    await stopAllFlashlight();
    await stopAllVibration();
    hidden.mockRestore();
  }
});
