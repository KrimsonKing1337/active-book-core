import type { AudioEffect } from '@active-book/types';

import type { RootState } from '@store';
import type { PageVisit, State as MainState } from '@store/main/@types';

import { store } from '@store';

import { mainSelectors } from '@store/main';
import { audioEffectsActions } from '@store/effects/audio/audio';

import { isEffectActive } from '@utils/effects/lifetime';

import { AudioActivation } from './AudioActivation';
import { RetiringAudio } from './RetiringAudio';
import { removeOwnedAudio } from './ownedAudio';

import {
  type AudioDescription,
  describeAudio,
  normalizeAudioDescription,
} from './descriptions';

type DesiredAudio = {
  description: AudioDescription;
  identity: string;
};

type LeaveOptions = {
  activationsToFade: AudioActivation[];
  isReplacement?: boolean;
};

type DiscardObsoletePreparationsOptions = {
  visit: PageVisit;
  desiredAudio: Map<string, DesiredAudio>;
};

type ReconcilePageAudioOptions = {
  visit: PageVisit;
  activationsToFade: AudioActivation[];
};

export class BookAudio {
  private descriptions: readonly AudioDescription[] = [];
  private configuredDescriptions?: readonly AudioEffect<number>[];
  private readonly active = new Map<string, AudioActivation>();
  private readonly prepared = new Map<string, AudioActivation>();
  private readonly disposing = new Set<AudioActivation>();
  private readonly removed = new Map<string, string>();
  private readonly retiring = new RetiringAudio(this.dispose.bind(this));
  private removalVisitId?: number;
  private unsubscribe?: () => void;
  private lastSyncedMain?: MainState;
  private isAutoplayEnabled = false;
  private isSyncing = false;
  private needsSync = false;

  constructor(private readonly sessionId: string) {}

  start() {
    this.unsubscribe = store.subscribe(this.handleStoreChange);
    this.sync();
  }

  configure(descriptions: readonly AudioEffect<number>[], isAutoplayEnabled: boolean) {
    if (this.configuredDescriptions === descriptions && this.isAutoplayEnabled === isAutoplayEnabled) {
      return;
    }

    const ids = new Set<string>();
    const state = store.getState();
    const { audioInstances } = state.audioEffects;

    for (const descriptionCur of descriptions) {
      const { id, src } = descriptionCur;

      const hasId = typeof id === 'string' && !!id.trim();
      const hasSource = typeof src === 'string' && !!src.trim();

      if (!hasId || !hasSource) {
        throw new Error('Each book audio effect needs a nonempty ID and source');
      }

      if (Object.hasOwn(Object.prototype, id)) {
        throw new Error(`Audio ID "${id}" is reserved`);
      }

      if (ids.has(id)) {
        throw new Error(`Duplicate book audio ID "${id}"`);
      }

      const existing = audioInstances[id];

      if (existing && this.active.get(id)?.audio !== existing) {
        throw new Error(`Audio ID "${id}" is already registered`);
      }

      ids.add(id);
    }

    this.descriptions = descriptions.map(normalizeAudioDescription);
    this.configuredDescriptions = descriptions;
    this.isAutoplayEnabled = isAutoplayEnabled;

    this.sync();
  }

  hasDescription(id: string) {
    return this.descriptions.some((descriptionCur) => descriptionCur.id === id);
  }

  private handleStoreChange = () => {
    const state = store.getState();
    const { main } = state;

    this.updateRetiringVolume(state.volume);

    const previousMain = this.lastSyncedMain;

    if (!previousMain) {
      this.sync();

      return;
    }

    const hasSessionChanged = main.bookSessionId !== previousMain.bookSessionId;
    const hasPagesChanged = main.pageIds !== previousMain.pageIds;
    const hasVisitChanged = main.visit?.id !== previousMain.visit?.id;
    const hasPresentationChanged = main.visit?.presentedAt !== previousMain.visit?.presentedAt;
    const hasUnlockChanged = main.isAudioUnlocked !== previousMain.isAudioUnlocked;

    const needsReconciliation =
      hasSessionChanged
      || hasPagesChanged
      || hasVisitChanged
      || hasPresentationChanged
      || hasUnlockChanged;

    if (needsReconciliation) {
      this.sync();
    }
  };

  private volume = store.getState().volume;

  private updateRetiringVolume(volume: RootState['volume']) {
    if (volume === this.volume) {
      return;
    }

    const previous = this.volume;
    this.volume = volume;

    for (const { audio } of this.retiring.activations) {
      const { type } = audio;

      if (volume.global !== previous.global || volume[type] !== previous[type]) {
        audio.volume(volume[type] / 100);
      }
    }
  }

  private sync() {
    // Read navigation again if registration or an author callback dispatched during reconciliation.
    this.needsSync = true;

    if (this.isSyncing || !this.unsubscribe) {
      return;
    }

    this.isSyncing = true;

    try {
      while (this.needsSync) {
        this.needsSync = false;

        const state = store.getState();
        const { main } = state;

        if (main.bookSessionId !== this.sessionId || !main.visit) {
          this.close();

          return;
        }

        this.resetRemovals(main.visit.id);

        this.lastSyncedMain = main;

        this.reconcile(main.visit, mainSelectors.page(state));
      }
    } finally {
      this.isSyncing = false;
    }
  }

  private isCurrentVisit(visitId: number) {
    const state = store.getState();
    const { bookSessionId, visit } = state.main;

    if (!this.unsubscribe || bookSessionId !== this.sessionId) {
      return false;
    }

    return visit?.id === visitId;
  }

  private reconcile(visit: PageVisit, page: number) {
    const activationsToFade: AudioActivation[] = [];
    const desiredAudio = this.getDesiredAudio(page);

    try {
      this.discardObsoletePreparations({ visit, desiredAudio });

      for (const [idCur, activationCur] of this.active) {
        if (!this.isCurrentVisit(visit.id) || this.needsSync) {
          return;
        }

        const desiredEntry = desiredAudio.get(idCur);
        const hasSameDescription = desiredEntry?.identity === activationCur.identity;
        const isPageActivation = activationCur.description.autoPlay === 'onPageEnter';
        const hasVisitChanged = activationCur.visitId !== visit.id;

        if (isPageActivation && hasVisitChanged) {
          activationCur.timeline.cancelAutoplay();

          const isVisitPending = visit.presentedAt === null;

          const hasMatchingDescription = this.descriptions.some((descriptionCur) => {
            const identity = describeAudio(descriptionCur);

            return descriptionCur.id === idCur && identity === activationCur.identity;
          });

          // Keep the revealed instance available through preparation, including on exit.
          const shouldKeepUntilPresentation = isVisitPending && hasMatchingDescription;

          if (hasSameDescription || shouldKeepUntilPresentation) {
            continue;
          }
        }

        if (hasSameDescription) {
          activationCur.updateDescription(desiredEntry.description);

          continue;
        }

        // From this point close() must be able to find the activation even during unpublish.
        this.retiring.track(activationCur);
        this.active.delete(idCur);
        this.unpublish(activationCur);

        if (this.retiring.has(activationCur)) {
          this.leave(activationCur, { activationsToFade });
        }
      }

      for (const entryCur of desiredAudio.values()) {
        if (!this.isCurrentVisit(visit.id) || this.needsSync) {
          return;
        }

        const { description, identity } = entryCur;
        const { id } = description;

        if (this.removed.get(id) === identity) {
          continue;
        }

        if (description.autoPlay === 'onPageEnter') {
          this.reconcilePageAudio(entryCur, { visit, activationsToFade });

          continue;
        }

        const activation = this.active.get(id) ?? this.enter(entryCur, visit.id);

        if (!activation || !this.isActive(activation)) {
          continue;
        }

        activation.prepare(visit.id);

        if (!this.isCurrentVisit(visit.id) || this.needsSync) {
          return;
        }

        if (visit.presentedAt !== null && this.isActive(activation)) {
          activation.timeline.present(visit.presentedAt);
        }

        activation.timeline.update();
      }
    } finally {
      this.retiring.fadeOut(activationsToFade);
    }
  }

  private discardObsoletePreparations(options: DiscardObsoletePreparationsOptions) {
    const { visit, desiredAudio } = options;

    for (const [idCur, activationCur] of this.prepared) {
      const isDesired = desiredAudio.get(idCur)?.identity === activationCur.identity;
      const isCurrentVisit = activationCur.visitId === visit.id;
      const shouldKeepPreparation = isCurrentVisit && isDesired;

      if (!shouldKeepPreparation || this.removed.has(idCur)) {
        this.dispose(activationCur);
      }
    }
  }

  private reconcilePageAudio(entry: DesiredAudio, options: ReconcilePageAudioOptions) {
    const { visit, activationsToFade } = options;
    const { description } = entry;
    const { id } = description;

    const previous = this.active.get(id);

    if (previous?.visitId === visit.id && previous.identity === entry.identity) {
      previous.timeline.update();

      return;
    }

    const activation = this.prepared.get(id) ?? this.createActivation(entry);

    this.prepared.set(id, activation);

    activation.updateDescription(description);
    activation.prepare(visit.id);

    if (visit.presentedAt === null) {
      return;
    }

    if (!this.isCurrentVisit(visit.id) || this.needsSync) {
      return;
    }

    this.prepared.delete(id);

    const { audio, timeline } = activation;
    const { volume } = store.getState();

    audio.volume(volume[audio.type] / 100);
    timeline.present(visit.presentedAt);

    if (previous) {
      this.retiring.track(previous);
      previous.timeline.destroy();
    }

    this.publish(activation, previous);

    if (previous && this.retiring.has(previous)) {
      this.leave(previous, { activationsToFade, isReplacement: true });
    }

    timeline.update();
  }

  private getDesiredAudio(page: number) {
    const desiredAudio = new Map<string, DesiredAudio>();

    for (const descriptionCur of this.descriptions) {
      if (isEffectActive(descriptionCur.lifetime, page)) {
        const identity = describeAudio(descriptionCur);

        desiredAudio.set(descriptionCur.id, {
          description: descriptionCur,
          identity,
        });
      }
    }

    return desiredAudio;
  }

  private enter(entry: DesiredAudio, visitId: number) {
    const { description, identity } = entry;

    const state = store.getState();
    const existing = state.audioEffects.audioInstances[description.id];

    if (existing) {
      throw new Error(`Audio ID "${description.id}" is already registered`);
    }

    for (const activationCur of this.retiring.activations) {
      if (activationCur.identity !== identity) {
        continue;
      }

      const restored = this.retiring.restore(activationCur);

      if (!this.isCurrentVisit(visitId) || this.needsSync) {
        if (restored) {
          this.dispose(activationCur);
        }

        return;
      }

      if (restored) {
        activationCur.updateDescription(description);

        this.publish(activationCur);

        return activationCur;
      }
    }

    const activation = this.createActivation(entry);

    this.publish(activation);

    return activation;
  }

  private createActivation({ description, identity }: DesiredAudio) {
    return new AudioActivation({
      description,
      identity,
      canPlayManually: this.canPlayManually,
      canAutoplay: this.canAutoplay,
      beforeManualPlay: this.beforeManualPlay,
      stop: this.stop,
      remove: this.handleUnload,
    });
  }

  private isActive = (activation: AudioActivation) => {
    const {
      id,
      lifetime,
      autoPlay,
    } = activation.description;
    const state = store.getState();

    const isCurrentSession = state.main.bookSessionId === this.sessionId;

    if (!this.unsubscribe || !isCurrentSession) {
      return false;
    }

    const isCurrentActivation = this.active.get(id) === activation;

    if (!isCurrentActivation || activation.audio.isUnloading) {
      return false;
    }

    const currentPage = mainSelectors.page(state);

    return autoPlay === 'onPageEnter' || isEffectActive(lifetime, currentPage);
  };

  private canAutoplay = (activation: AudioActivation) => {
    const state = store.getState();
    const { isAudioUnlocked, visit } = state.main;

    if (!this.isActive(activation)) {
      return false;
    }

    if (!this.isAutoplayEnabled || !isAudioUnlocked) {
      return false;
    }

    const { id } = activation.audio;
    const isPageActivation = activation.description.autoPlay === 'onPageEnter';

    if (isPageActivation && visit?.id !== activation.visitId) {
      return false;
    }

    for (const activationCur of this.retiring.activations) {
      if (activationCur.audio.id === id) {
        return false;
      }
    }

    return !this.isDisposing(id);
  };

  private canPlayManually = (activation: AudioActivation) => {
    return this.isActive(activation) && !this.isDisposing(activation.audio.id);
  };

  private isDisposing(id: string) {
    // A registry or resource dispatch can reenter before physical unload finishes.
    for (const activationCur of this.disposing) {
      if (activationCur.audio.id === id) {
        return true;
      }
    }

    return false;
  }

  private beforeManualPlay = (activation: AudioActivation) => {
    for (const activationCur of this.retiring.activations) {
      if (!this.isActive(activation)) {
        return;
      }

      if (activationCur.audio.id === activation.audio.id) {
        this.dispose(activationCur);
      }
    }
  };

  private publish(activation: AudioActivation, previous?: AudioActivation) {
    const { audio } = activation;

    this.active.set(audio.id, activation);

    removeOwnedAudio.set(audio, () => this.remove(activation));

    if (previous) {
      const action = audioEffectsActions.replaceAudioInstance({
        previous: previous.audio,
        instance: audio,
      });

      store.dispatch(action);

      return;
    }

    store.dispatch(audioEffectsActions.setAudioInstance(audio));
  }

  private unpublish({ audio }: AudioActivation) {
    store.dispatch(audioEffectsActions.unregisterAudioInstance({ id: audio.id, instance: audio }));
  }

  private leave(activation: AudioActivation, options: LeaveOptions) {
    const { activationsToFade, isReplacement } = options;

    activation.leave();

    if (!this.retiring.has(activation)) {
      return;
    }

    const {
      audio,
      description,
      timeline,
    } = activation;

    if (!audio.hasCurrentPlayback()) {
      this.dispose(activation);

      return;
    }

    if (audio.isHalting) {
      activationsToFade.push(activation);

      return;
    }

    const shouldWaitForEnd = !isReplacement && description.waitTillTheEnd;

    if (shouldWaitForEnd && !timeline.hasReachedStop) {
      this.retiring.waitForEnd(activation);

      return;
    }

    if (description.fadeOut) {
      activationsToFade.push(activation);

      return;
    }

    this.dispose(activation);
  }

  private stop = (activation: AudioActivation) => {
    if (this.isActive(activation)) {
      void activation.audio.stop(activation.description.fadeOut);

      return;
    }

    if (!this.retiring.has(activation) || this.retiring.isFading(activation)) {
      return;
    }

    const { audio, description } = activation;

    if (description.fadeOut && audio.hasCurrentPlayback()) {
      void audio.stop(true);
      this.retiring.fadeOut([activation]);

      return;
    }

    void audio.stop();

    if (this.retiring.has(activation)) {
      this.dispose(activation);
    }
  };

  private resetRemovals(visitId?: number) {
    if (this.removalVisitId !== visitId) {
      this.removed.clear();
      this.removalVisitId = visitId;
    }
  }

  private remove(activation: AudioActivation) {
    const { id } = activation.audio;

    if (this.active.get(id) === activation) {
      const state = store.getState();
      const visitId = state.main.visit?.id;

      this.resetRemovals(visitId);
      this.removed.set(id, activation.identity);

      const prepared = this.prepared.get(id);

      this.dispose(activation);

      if (prepared?.identity === activation.identity && this.prepared.get(id) === prepared) {
        this.dispose(prepared);
      }
    }
  }

  private handleUnload = (activation: AudioActivation) => {
    if (this.active.get(activation.audio.id) === activation) {
      this.remove(activation);
    } else if (this.retiring.has(activation)) {
      this.dispose(activation);
    }
  };

  private dispose(activation: AudioActivation) {
    if (this.disposing.has(activation)) {
      return;
    }

    const { audio } = activation;

    this.disposing.add(activation);

    try {
      this.retiring.remove(activation);

      if (this.prepared.get(audio.id) === activation) {
        this.prepared.delete(audio.id);
      }

      if (this.active.get(audio.id) === activation) {
        this.active.delete(audio.id);
        this.unpublish(activation);
      }

      removeOwnedAudio.delete(audio);
      activation.dispose();
    } finally {
      this.disposing.delete(activation);
    }

    const successor = this.active.get(audio.id);

    successor?.timeline.update();
  }

  close() {
    this.unsubscribe?.();
    this.unsubscribe = undefined;

    this.lastSyncedMain = undefined;
    this.resetRemovals();

    for (const activationCur of this.prepared.values()) {
      this.dispose(activationCur);
    }

    for (const activationCur of this.active.values()) {
      this.dispose(activationCur);
    }

    for (const activationCur of this.retiring.activations) {
      this.dispose(activationCur);
    }
  }
}
