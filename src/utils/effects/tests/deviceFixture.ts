import { getNativeHardware } from '../nativeHardware';

export const deferred = <Result>() => {
  let resolve!: (value: Result) => void;
  const promise = new Promise<Result>((resolvePromise) => {
    resolve = resolvePromise;
  });

  return { promise, resolve };
};

export const createHardwareFixture = (transport: 'web' | 'native') => {
  const vibrate = jest.fn<boolean, [number]>(() => true);
  const setEnabled = jest.fn<boolean | Promise<boolean>, [boolean]>(() => true);
  const isAvailable = jest.fn<boolean | Promise<boolean>, []>(() => true);

  let torch = false;
  let trackState: MediaStreamTrackState = 'live';

  const track = {
    get readyState() {
      return trackState;
    },
    getCapabilities: () => ({ torch: [false, true] }),
    getSettings: () => ({ torch }),
    stop: jest.fn(() => {
      trackState = 'ended';
      torch = false;
    }),
    applyConstraints: async ({ advanced }: {
      advanced: [{
        torch: boolean
      }]
    }) => {
      const [constraints] = advanced;
      const enabled = constraints.torch;
      const applied = await setEnabled(enabled);

      if (!applied) {
        throw new Error('Torch write rejected');
      }

      if (trackState === 'live') {
        torch = enabled;
      }
    },
  };
  const stream = {
    getTracks: () => [track],
    getVideoTracks: () => [track],
  };
  const getUserMedia = jest.fn(() => Promise.resolve(stream));

  if (transport === 'native') {
    jest.mocked(getNativeHardware).mockReturnValue({
      vibration: { vibrate: (duration) => vibrate(duration) },
      flashlight: {
        isAvailable: () => isAvailable(),
        setEnabled: (enabled) => setEnabled(enabled),
      },
    });
  } else {
    jest.mocked(getNativeHardware).mockReturnValue(undefined);
  }

  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia },
  });
  Object.defineProperty(navigator, 'vibrate', {
    configurable: true,
    value: vibrate,
  });

  return {
    getUserMedia,
    isAvailable,
    setEnabled,
    stream,
    track,
    vibrate,
  };
};
