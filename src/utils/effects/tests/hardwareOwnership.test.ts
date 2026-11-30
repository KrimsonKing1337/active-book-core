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

jest.mock('../nativeHardware', () => ({
  getNativeHardware: jest.fn(),
}));

const canStart = () => true;

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(async () => {
  await stopAllFlashlight();
  await stopAllVibration();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe.each(['web', 'native'] as const)('%s hardware', (transport) => {
  test('a new vibration supersedes an older client and repeated pulses from the same client', async () => {
    const { vibrate } = createHardwareFixture(transport);
    const older = createVibrationClient();
    const current = createVibrationClient();

    await startVibration(older.prepare(), { duration: 100, canStart });
    const first = current.prepare();

    await startVibration(first, { duration: 200, canStart });
    older.stop();

    const second = current.prepare();
    await startVibration(second, { duration: 300, canStart });
    first.stop();
    await jest.advanceTimersByTimeAsync(0);

    expect(vibrate.mock.calls).toEqual([
      [100],
      [200],
      [300],
    ]);

    current.stop();
    await jest.advanceTimersByTimeAsync(0);

    expect(vibrate).toHaveBeenLastCalledWith(0);
  });

  test('an older flashlight timeout and cleanup cannot stop the current flashlight', async () => {
    const { setEnabled } = createHardwareFixture(transport);
    const older = createFlashlightClient();
    const current = createFlashlightClient();

    await startFlashlight(older.prepare(), { duration: 10, canStart });
    await startFlashlight(current.prepare(), { duration: 50, canStart });
    older.stop();
    await jest.advanceTimersByTimeAsync(10);

    expect(setEnabled.mock.calls).toEqual([[true], [true]]);

    await jest.advanceTimersByTimeAsync(40);

    expect(setEnabled.mock.calls).toEqual([
      [true],
      [true],
      [false],
    ]);
  });

  test('a rejected activation leaves the successful owner in control', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const { setEnabled, vibrate } = createHardwareFixture(transport);
    const flashlight = createFlashlightClient();
    const vibration = createVibrationClient();

    const firstLight = flashlight.prepare();
    const firstVibration = vibration.prepare();

    await startFlashlight(firstLight, { duration: undefined, canStart });
    await startVibration(firstVibration, { duration: 100, canStart });

    setEnabled.mockReturnValueOnce(false);
    vibrate.mockReturnValueOnce(false);

    const failedLight = await startFlashlight(flashlight.prepare(), { duration: undefined, canStart });
    const failedVibration = await startVibration(vibration.prepare(), { duration: 200, canStart });

    expect(failedLight).toBe(false);
    expect(failedVibration).toBe(false);

    firstLight.stop();
    firstVibration.stop();
    await jest.advanceTimersByTimeAsync(0);

    expect(setEnabled.mock.calls).toEqual([
      [true],
      [true],
      [false],
    ]);
    expect(vibrate.mock.calls).toEqual([
      [100],
      [200],
      [0],
    ]);
  });

  test('an in-flight flashlight off settles before the next enable reaches the transport', async () => {
    const { setEnabled } = createHardwareFixture(transport);
    const first = createFlashlightClient().prepare();
    const second = createFlashlightClient().prepare();

    await startFlashlight(first, { duration: undefined, canStart });
    const oldStop = deferred<boolean>();
    setEnabled.mockReturnValueOnce(oldStop.promise);

    first.stop();
    const replacement = startFlashlight(second, { duration: undefined, canStart });
    await jest.advanceTimersByTimeAsync(0);

    expect(setEnabled.mock.calls).toEqual([[true], [false]]);

    oldStop.resolve(true);
    await expect(replacement).resolves.toBe(true);
    expect(setEnabled.mock.calls).toEqual([
      [true],
      [false],
      [true],
    ]);
  });

  test('global stop invalidates both an in-flight flashlight enable and a pending pulse', async () => {
    const { setEnabled, track } = createHardwareFixture(transport);
    const activation = deferred<boolean>();
    setEnabled.mockReturnValueOnce(activation.promise);

    const first = createFlashlightClient().prepare();
    const pending = createFlashlightClient().prepare();
    const start = startFlashlight(first, { duration: 20, canStart });
    await jest.advanceTimersByTimeAsync(0);

    expect(setEnabled.mock.calls).toEqual([[true]]);

    const stopped = stopAllFlashlight();

    expect(first.signal.aborted).toBe(true);
    expect(pending.signal.aborted).toBe(true);

    if (transport === 'web') {
      expect(track.readyState).toBe('ended');
    }

    activation.resolve(true);
    await expect(start).resolves.toBe(false);
    await stopped;

    const delayedStart = await startFlashlight(pending, { duration: 20, canStart });

    expect(delayedStart).toBe(false);

    if (transport === 'native') {
      expect(setEnabled).toHaveBeenLastCalledWith(false);
    } else {
      expect(track.getSettings().torch).toBe(false);
    }

    expect(setEnabled.mock.calls.filter(([enabled]) => enabled)).toHaveLength(1);
  });

  test('global vibration stop leaves a flashlight impulse alone and revokes pending vibration', async () => {
    const { setEnabled, vibrate } = createHardwareFixture(transport);
    const current = createVibrationClient().prepare();
    const pending = createVibrationClient().prepare();
    const flash = createFlashlightClient().prepare();

    await startFlashlight(flash, { duration: undefined, canStart });
    await startVibration(current, { duration: 100, canStart });
    await stopAllVibration();

    const delayedStart = await startVibration(pending, { duration: 200, canStart });

    expect(delayedStart).toBe(false);
    expect(flash.signal.aborted).toBe(false);
    expect(setEnabled.mock.calls).toEqual([[true]]);
    expect(vibrate.mock.calls).toEqual([[100], [0]]);
  });
});

test('a camera stream returned after all requesters are cancelled is released', async () => {
  const {
    getUserMedia,
    setEnabled,
    stream,
    track,
  } = createHardwareFixture('web');
  const permission = deferred<typeof stream>();
  getUserMedia.mockReturnValueOnce(permission.promise);

  const client = createFlashlightClient();
  const start = startFlashlight(client.prepare(), { duration: undefined, canStart });
  client.stop();

  permission.resolve(stream);
  await expect(start).resolves.toBe(false);

  expect(setEnabled).not.toHaveBeenCalled();
  expect(track.stop).toHaveBeenCalledTimes(1);
});

test('late Native availability cannot restart a stopped client or displace another owner', async () => {
  const { setEnabled, isAvailable } = createHardwareFixture('native');
  const availability = deferred<boolean>();
  isAvailable.mockReturnValueOnce(availability.promise);

  const client = createFlashlightClient();
  const start = startFlashlight(client.prepare(), { duration: undefined, canStart });
  client.stop();

  const current = createFlashlightClient().prepare();
  await startFlashlight(current, { duration: undefined, canStart });

  availability.resolve(true);
  await expect(start).resolves.toBe(false);

  expect(current.signal.aborted).toBe(false);
  expect(setEnabled.mock.calls).toEqual([[true]]);
});

test('a failed Web vibration cannot leave an owner that tries to stop a motor', async () => {
  const { vibrate } = createHardwareFixture('web');
  vibrate.mockReturnValue(false);

  const pulse = createVibrationClient().prepare();
  const started = await startVibration(pulse, { duration: 100, canStart });
  await stopAllVibration();

  expect(started).toBe(false);
  expect(vibrate.mock.calls).toEqual([[100]]);
});

test('a camera returned after global stop cannot replace the newly opened track', async () => {
  const previous = createHardwareFixture('web');
  const permission = deferred<typeof previous.stream>();
  previous.getUserMedia.mockReturnValueOnce(permission.promise);

  const oldPulse = createFlashlightClient().prepare();
  const oldStart = startFlashlight(oldPulse, { duration: undefined, canStart });
  await stopAllFlashlight();

  const current = createHardwareFixture('web');
  const currentPulse = createFlashlightClient().prepare();
  await startFlashlight(currentPulse, { duration: undefined, canStart });

  permission.resolve(previous.stream);
  await expect(oldStart).resolves.toBe(false);
  expect(previous.track.stop).toHaveBeenCalledTimes(1);
  expect(current.track.getSettings().torch).toBe(true);
});

test('cancelling a Web pulse settles its own wait while a current pulse shares the camera request', async () => {
  const {
    getUserMedia,
    setEnabled,
    stream,
  } = createHardwareFixture('web');
  const permission = deferred<typeof stream>();
  getUserMedia.mockReturnValueOnce(permission.promise);

  const client = createFlashlightClient();
  const waiting = startFlashlight(client.prepare(), { duration: undefined, canStart });
  client.stop();
  await expect(waiting).resolves.toBe(false);

  const current = startFlashlight(client.prepare(), { duration: undefined, canStart });
  expect(getUserMedia).toHaveBeenCalledTimes(1);
  expect(setEnabled).not.toHaveBeenCalled();

  permission.resolve(stream);
  await expect(current).resolves.toBe(true);
  expect(setEnabled.mock.calls).toEqual([[true]]);
});
