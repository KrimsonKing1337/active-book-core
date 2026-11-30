type TorchCapabilities = Omit<MediaTrackCapabilities, 'torch'> & {
  torch?: boolean | readonly boolean[]
};
type TorchSettings = MediaTrackSettings & {
  torch?: boolean
};

type Preparation = {
  consumers: Set<AbortSignal>;
  track: Promise<MediaStreamTrack | null>;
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

const openCamera = async (consumers: Set<AbortSignal>) => {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'environment' },
  });

  const candidate = stream.getVideoTracks()[0];

  let keepTrack = false;

  try {
    const current = preparation;

    if (!current || !candidate) {
      return null;
    }

    const consumersAreTheSame = current.consumers === consumers;

    const hasConsumer = [...consumers].some((signal) => {
      return !signal.aborted;
    });

    if (!consumersAreTheSame || !hasConsumer) {
      return null;
    }

    current.stream = stream;

    const supported = await supportsTorch(candidate);

    const isCurrentPreparation = preparation === current;

    const stillHasConsumer = [...consumers].some((signal) => {
      return !signal.aborted;
    });

    if (!supported || !isCurrentPreparation) {
      return null;
    }

    if (!stillHasConsumer || candidate.readyState !== 'live') {
      return null;
    }

    keepTrack = true;
    track = candidate;

    return track;
  } finally {
    for (const streamTrack of stream.getTracks()) {
      const shouldRelease = !keepTrack || streamTrack !== candidate;

      if (shouldRelease && streamTrack.readyState !== 'ended') {
        streamTrack.stop();
      }
    }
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
    const consumers = new Set([signal]);

    const pending = openCamera(consumers).finally(() => {
      if (preparation?.consumers === consumers) {
        preparation = undefined;
      }
    });

    preparation = { consumers, track: pending };
  } else {
    preparation.consumers.add(signal);
  }

  return preparation.track;
};

type Torch = MediaTrackConstraintSet & {
  torch: boolean
};

export const setWebFlashlight = async (enabled: boolean, candidate = track) => {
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
  const opening = preparation?.stream;

  preparation = undefined;

  const current = track;

  track = null;

  current?.stop();

  for (const streamTrack of opening?.getTracks() ?? []) {
    if (streamTrack.readyState !== 'ended') {
      streamTrack.stop();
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
