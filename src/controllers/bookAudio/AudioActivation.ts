import { store } from '@store';

import { registerPageResource } from '@hooks/pagePresentation/registerPageResource';

import { HowlWrapper } from '@utils/effects/audio/HowlWrapper';

import type { AudioDescription } from './descriptions';

import { AudioTimeline } from './AudioTimeline';

type ActivationOptions = {
  description: AudioDescription;
  identity: string;
  canPlayManually: (activation: AudioActivation) => boolean;
  canAutoplay: (activation: AudioActivation) => boolean;
  beforeManualPlay: (activation: AudioActivation) => void;
  stop: (activation: AudioActivation) => void;
  remove: (activation: AudioActivation) => void;
};

export class AudioActivation {
  readonly audio: HowlWrapper;
  readonly timeline: AudioTimeline;
  readonly identity: string;
  description: AudioDescription;
  private preparedVisitId: number | undefined;
  private cancelPreparation?: () => void;

  constructor(options: ActivationOptions) {
    const { description } = options;

    this.description = description;
    this.identity = options.identity;

    const {
      id,
      src,
      format,
      loop,
      type,
      relativeVolume,
      autoPlay,
    } = description;

    const formatCopy = [...format];

    const beforePlay = () => {
      this.timeline.beforeManualPlay();
      options.beforeManualPlay(this);
    };

    this.audio = new HowlWrapper({
      id,
      src: [src],
      format: formatCopy,
      loop,
      type,
      relativeVolume,

      beforePlay,
      canPlay: () => options.canPlayManually(this),
      // Keep a delayed transport start silent until it confirms ownership of this page.
      holdManualStart: autoPlay === 'onPageEnter',
      beforeHalt: () => this.timeline.cancelAutoplay(),
      onUnload: () => options.remove(this),
    });

    const canPlay = () => {
      const isReady = this.audio.loadOutcome === 'ready';
      const canAutoplay = options.canAutoplay(this);

      return isReady && canAutoplay;
    };

    this.timeline = new AudioTimeline({
      audio: this.audio,
      description,
      canPlay,
      stop: () => options.stop(this),
    });
  }

  updateDescription(description: AudioDescription) {
    if (description === this.description) {
      return;
    }

    const previousVolume = this.description.relativeVolume;

    this.description = description;

    if (description.relativeVolume !== previousVolume) {
      this.audio.setRelativeVolume(description.relativeVolume);
    }
  }

  prepare(visitId: number) {
    if (this.preparedVisitId === visitId) {
      return;
    }

    const cancelPreparation = this.cancelPreparation;
    this.cancelPreparation = undefined;

    this.preparedVisitId = visitId;
    cancelPreparation?.();

    if (this.audio.loadOutcome === 'ready') {
      return;
    }

    const cancelResource = registerPageResource(store, {
      visitId,
      prepare: this.audio.observeLoad,
    });

    const stopObservingLoad = this.audio.observeLoad((outcome) => {
      if (outcome === 'ready') {
        this.timeline.update();
      }
    });

    const cancel = () => {
      stopObservingLoad?.();
      cancelResource?.();
    };

    if (this.preparedVisitId === visitId) {
      this.cancelPreparation = cancel;
    } else {
      cancel();
    }
  }

  get visitId() {
    return this.preparedVisitId;
  }

  leave() {
    const cancel = this.cancelPreparation;

    this.cancelPreparation = undefined;
    this.preparedVisitId = undefined;
    this.timeline.cancelAutoplay();

    cancel?.();
  }

  dispose() {
    this.timeline.destroy();
    void this.audio.unload({ immediate: true });
    this.leave();
  }
}
