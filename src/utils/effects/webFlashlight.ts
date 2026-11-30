type TorchCapabilities = Omit<MediaTrackCapabilities, 'torch'> & {
  torch?: boolean | readonly boolean[]
};

type TorchSettings = MediaTrackSettings & {
  torch?: boolean
};

type CameraResultTrack = {
  track: MediaStreamTrack | null
};

type CameraResultError = {
  error: unknown
};

type CameraResult = CameraResultTrack | CameraResultError;

type Preparation = {
  consumers: Set<(result: CameraResult) => void>;
  stream?: MediaStream;
};

let track: MediaStreamTrack | null = null;
let preparation: Preparation | undefined;

export const canPrepareWebFlashlight = () => {
  return !!navigator.mediaDevices?.getUserMedia;
};

const supportsTorch = async (candidate: MediaStreamTrack) => {
  const capabilities: TorchCapabilities = candidate.getCapabilities?.() ?? {};

  const { torch } = capabilities;

  if (typeof torch === 'boolean') {
    return torch;
  }

  if (torch) {
    return torch.includes(true) && torch.includes(false);
  }

  if (typeof ImageCapture === 'undefined') {
    return false;
  }

  const photo = await new ImageCapture(candidate).getPhotoCapabilities();

  return photo.fillLightMode?.includes('flash') ?? false;
};

const openCamera = async (current: Preparation) => {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'environment' },
  });

  const candidate = stream.getVideoTracks()[0];

  let keepTrack = false;

  try {
    const isCurrentPreparation = preparation === current;
    const hasConsumers = current.consumers.size > 0;

    if (!isCurrentPreparation || !hasConsumers) {
      return null;
    }

    if (!candidate) {
      return null;
    }

    current.stream = stream;

    const supported = await supportsTorch(candidate);

    if (!supported || preparation !== current) {
      return null;
    }

    if (current.consumers.size === 0 || candidate.readyState !== 'live') {
      return null;
    }

    keepTrack = true;
    track = candidate;

    return track;
  } finally {
    for (const streamTrackCur of stream.getTracks()) {
      const shouldRelease = !keepTrack || streamTrackCur !== candidate;

      if (shouldRelease && streamTrackCur.readyState !== 'ended') {
        streamTrackCur.stop();
      }
    }
  }
};

const completePreparation = (current: Preparation, result: CameraResult) => {
  if (preparation === current) {
    preparation = undefined;
  }

  for (const finish of current.consumers) {
    finish(result);
  }
};

export const prepareWebFlashlight = (signal: AbortSignal) => {
  if (signal.aborted || !canPrepareWebFlashlight()) {
    return Promise.resolve(null);
  }

  if (track?.readyState === 'live') {
    return Promise.resolve(track);
  }

  if (!preparation) {
    const current: Preparation = { consumers: new Set() };

    preparation = current;

    // The browser permission prompt is shared and can outlive all current pulses.
    void openCamera(current).then(
      (track) => completePreparation(current, { track }),
      (error: unknown) => completePreparation(current, { error }),
    );
  }

  const current = preparation;

  return new Promise<MediaStreamTrack | null>((resolve, reject) => {
    const cancel = () => finish({ track: null });

    const finish = (result: CameraResult) => {
      current.consumers.delete(finish);
      signal.removeEventListener('abort', cancel);

      if ('error' in result) {
        reject(result.error);
      } else {
        resolve(result.track);
      }
    };

    if (signal.aborted) {
      cancel();

      return;
    }

    current.consumers.add(finish);
    signal.addEventListener('abort', cancel, { once: true });
  });
};

type Torch = MediaTrackConstraintSet & {
  torch: boolean;
};

export const setWebFlashlight = async (
  enabled: boolean,
  candidate = track,
) => {
  if (!candidate || candidate.readyState !== 'live') {
    return !enabled;
  }

  const torch: Torch = { torch: enabled };

  await candidate.applyConstraints({ advanced: [torch] });

  if (candidate.readyState !== 'live') {
    return !enabled;
  }

  const settings: TorchSettings = candidate.getSettings();

  return settings.torch === undefined || settings.torch === enabled;
};

export const releaseWebFlashlight = () => {
  const opening = preparation;

  if (opening) {
    completePreparation(opening, { track: null });
  }

  const current = track;

  track = null;

  current?.stop();

  const streamTracks = opening?.stream?.getTracks() ?? [];

  for (const streamTrackCur of streamTracks) {
    if (streamTrackCur.readyState !== 'ended') {
      streamTrackCur.stop();
    }
  }
};

export const deactivateWebFlashlight = async () => {
  const current = track;

  try {
    const stopped = await setWebFlashlight(false, current);

    if (stopped) {
      return true;
    }
  } catch (error) {
    console.error('Could not disable the Web torch on its track', error);
  }

  // Ending the track is the fallback when the browser rejects switching off the torch.
  current?.stop();

  if (track === current) {
    track = null;
  }

  return true;
};
