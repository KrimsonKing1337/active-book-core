import {
  StrictMode,
  type PropsWithChildren,
} from 'react';

import { act, renderHook } from '@testing-library/react';

import { StoreProvider, store } from '@store';
import { mainActions } from '@store/main';
import { configActions } from '@store/config';

import { HardwareEffectsContext } from '@controllers/hardwareEffects/context';

import { BookPresentationContext } from '@hooks/pagePresentation/context';
import { useFlashlight, useHardwareController } from '@hooks/effects';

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

import { createHardwareFixture, deferred } from './deviceFixture';
import {
  openBook,
  present,
  sessionId,
  targetPage,
} from './hardwarePresentation';

jest.mock('../nativeHardware', () => ({
  getNativeHardware: jest.fn(),
}));

const registry = new Map();

const wrapper = ({ children }: PropsWithChildren) => (
  <StrictMode>
    <StoreProvider>
      <BookPresentationContext value={sessionId}>
        <HardwareEffectsContext value={registry}>
          {children}
        </HardwareEffectsContext>
      </BookPresentationContext>
    </StoreProvider>
  </StrictMode>
);

test('StrictMode launches one declarative pulse and its unmount leaves a newer imperative pulse alone', async () => {
  jest.useFakeTimers();
  const { vibrate } = createHardwareFixture('web');
  const hidden = jest.spyOn(document, 'hidden', 'get').mockReturnValue(false);

  try {
    store.dispatch(mainActions.setIsVibrationAvailable(true));
    openBook();

    const declarative = renderHook(() => useVibration({
      id: 'scripted-pulse',
      lifetime: { type: 'page', page: 1 },
      autoPlay: 'onRangeEnter',
      delay: 10,
      duration: 30,
    }), { wrapper });

    act(present);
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
    store.dispatch(mainActions.closeBookSession(sessionId));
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

describe('book hardware declarations', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(document, 'hidden', 'get').mockReturnValue(false);
    store.dispatch(configActions.setFlashlight(true));
    store.dispatch(configActions.setVibration(true));
    store.dispatch(mainActions.setIsVibrationAvailable(true));
    openBook();
  });

  afterEach(async () => {
    store.dispatch(mainActions.closeBookSession(sessionId));
    await Promise.all([stopAllFlashlight(), stopAllVibration()]);
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  const advance = (duration: number) => act(() => jest.advanceTimersByTimeAsync(duration));

  test.each([
    'onRangeEnter',
    'onPageEnter',
    'never',
  ] as const)('executes both effect types with %s', async (autoPlay) => {
    const { vibrate, setEnabled } = createHardwareFixture('native');
    const { result } = renderHook(() => {
      const shared = {
        lifetime: { type: 'range', range: [{ from: 1, to: 2 }] } as const,
        autoPlay,
        delay: 10,
      };
      useVibration({
        ...shared,
        id: 'shake',
        duration: 50,
      });
      useFlashlight({
        ...shared,
        id: 'light',
        duration: 200,
      });

      return {
        shake: useHardwareController('shake'),
        light: useHardwareController('light'),
      };
    }, { wrapper });

    await advance(100);
    expect(vibrate).not.toHaveBeenCalled();
    expect(setEnabled).not.toHaveBeenCalled();

    act(present);
    await advance(10);

    let firstStarts = 1;

    if (autoPlay === 'never') {
      firstStarts = 0;
    }

    expect(vibrate).toHaveBeenCalledTimes(firstStarts);
    expect(setEnabled).toHaveBeenCalledTimes(firstStarts);

    act(() => targetPage(2));
    await advance(10);
    expect(vibrate).toHaveBeenCalledTimes(firstStarts);
    expect(setEnabled).toHaveBeenCalledTimes(firstStarts);

    act(present);
    await advance(10);

    if (autoPlay === 'onPageEnter') {
      expect(vibrate.mock.calls).toEqual([
        [50],
        [0],
        [50],
      ]);
      expect(setEnabled.mock.calls).toEqual([
        [true],
        [false],
        [true],
      ]);
    } else {
      expect(vibrate).toHaveBeenCalledTimes(firstStarts);
      expect(setEnabled).toHaveBeenCalledTimes(firstStarts);
    }

    act(() => {
      void result.current.shake.play();
      void result.current.light.play();
    });
    await advance(0);
    expect(vibrate).toHaveBeenLastCalledWith(50);
    expect(setEnabled).toHaveBeenLastCalledWith(true);
  });

  test('settings cancel pending camera permission and the running motor, including imperative calls', async () => {
    const {
      getUserMedia,
      stream,
      setEnabled,
      vibrate,
    } = createHardwareFixture('web');
    const permission = deferred<typeof stream>();
    getUserMedia.mockReturnValueOnce(permission.promise);

    const { result } = renderHook(() => ({
      ...useVibration(),
      ...useFlashlight(),
    }), { wrapper });

    act(() => {
      result.current.vibrationOn(100);
      void result.current.flashlightOn();
    });
    await advance(0);
    expect(vibrate).toHaveBeenCalledWith(100);
    expect(getUserMedia).toHaveBeenCalledTimes(1);

    act(() => {
      store.dispatch(configActions.setVibration(false));
      store.dispatch(configActions.setFlashlight(false));
      result.current.vibrationOn(60);
      void result.current.flashlightOn();
    });
    permission.resolve(stream);
    await advance(0);

    expect(vibrate.mock.calls).toEqual([[100], [0]]);
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(setEnabled).not.toHaveBeenCalled();

    act(() => {
      store.dispatch(configActions.setVibration(true));
      store.dispatch(configActions.setFlashlight(true));
    });
    await advance(1_000);
    expect(vibrate.mock.calls).toEqual([[100], [0]]);
    expect(setEnabled).not.toHaveBeenCalled();
  });

  test('timed torch waits for permission and duration, and indefinite playback waits only for start', async () => {
    const { isAvailable, setEnabled } = createHardwareFixture('native');
    const permission = deferred<boolean>();
    isAvailable.mockReturnValueOnce(permission.promise);
    const { result } = renderHook(useFlashlight, { wrapper });
    const ended = jest.fn();

    act(() => {
      void result.current.flashlightOn(40).then(ended);
    });
    await advance(90);
    expect(setEnabled).not.toHaveBeenCalled();
    expect(ended).not.toHaveBeenCalled();

    permission.resolve(true);
    await advance(0);
    expect(setEnabled.mock.calls).toEqual([[true]]);
    await advance(39);
    expect(ended).not.toHaveBeenCalled();
    await advance(1);
    expect(setEnabled.mock.calls).toEqual([[true], [false]]);
    expect(ended).toHaveBeenCalledTimes(1);

    await act(() => result.current.flashlightOn());
    await advance(300);
    expect(setEnabled.mock.calls).toEqual([
      [true],
      [false],
      [true],
    ]);
    act(result.current.flashlightOff);
    await advance(0);
    expect(setEnabled.mock.calls).toEqual([
      [true],
      [false],
      [true],
      [false],
    ]);
  });

  test('a late camera grant from an obsolete visit cannot light the torch after leaving', async () => {
    const {
      getUserMedia,
      stream,
      setEnabled,
    } = createHardwareFixture('web');
    const permission = deferred<typeof stream>();
    getUserMedia.mockReturnValueOnce(permission.promise);
    renderHook(() => useFlashlight({
      id: 'light',
      lifetime: { type: 'range', range: [{ from: 1, to: 2 }] },
      autoPlay: 'onRangeEnter',
      duration: 80,
    }), { wrapper });

    act(present);
    await advance(1);
    expect(getUserMedia).toHaveBeenCalledTimes(1);

    act(() => targetPage(3));
    permission.resolve(stream);
    await advance(1);
    expect(setEnabled).not.toHaveBeenCalled();
    act(present);
    expect(setEnabled).not.toHaveBeenCalled();
  });
});
