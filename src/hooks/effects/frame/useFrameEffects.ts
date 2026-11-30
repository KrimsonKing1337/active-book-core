import {
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
} from 'react';

import type { JsonObject, VisualEffectRegistration } from '@active-book/types';

import { VisualEffectsContext } from '@controllers/visualEffects';
import { FEEDBACK_DEFINITION, FRAME_DEFINITION } from '@controllers/visualEffects/constants';

import type {
  FrameEffect,
  FrameShadowItem,
  FrameTextItem,
} from './@types';

const emptySnapshot: readonly VisualEffectRegistration[] = [];

const getEmptySnapshot = () => emptySnapshot;
const subscribeEmpty = () => () => {};

export type UpdateShadowOptions = {
  effectId: string;
  shadowId: string;
  changes: Partial<FrameShadowItem>;
};

export type UpdateTextOptions = {
  effectId: string;
  textId: string;
  changes: Partial<FrameTextItem>;
};

type UpdateItemOptions = {
  effectId: string;
  itemId: string;
  kind: 'shadow' | 'text';
  changes: Partial<FrameShadowItem> | Partial<FrameTextItem>;
};

export const useFrameEffects = () => {
  const session = useContext(VisualEffectsContext);

  const subscribe = session?.subscribe ?? subscribeEmpty;
  const snapshot = session?.getSnapshot ?? getEmptySnapshot;

  const registrations = useSyncExternalStore(
    subscribe,
    snapshot,
    snapshot,
  );

  const effects = useMemo(() => {
    const result: Record<string, FrameEffect> = {};

    for (const registrationCur of registrations) {
      const {
        id,
        definitionId,
        params,
      } = registrationCur.effect;

      if (definitionId === FRAME_DEFINITION || definitionId === FEEDBACK_DEFINITION) {
        // The built-in definition stores the typed frame options as JSON.
        result[id] = {
          ...params,
          id,
        } as FrameEffect;
      }
    }

    return result;
  }, [registrations]);

  const updateItem = useCallback(({
    changes,
    effectId,
    itemId,
    kind,
  }: UpdateItemOptions) => {
    if (!session) {
      return;
    }

    const registration = session.getSnapshot().find((itemCur) => {
      return itemCur.effect.id === effectId;
    });

    if (!registration) {
      return;
    }

    const { definitionId } = registration.effect;

    const isFrameDefinition = definitionId === FRAME_DEFINITION;
    const isFeedbackDefinition = definitionId === FEEDBACK_DEFINITION;

    const isSupportedDefinition = isFrameDefinition || isFeedbackDefinition;

    if (!isSupportedDefinition) {
      return;
    }

    const options = registration.effect.params as JsonObject & Omit<FrameEffect, 'id' | 'Component'>;

    const previous = options[kind];

    if (!previous || previous.id !== itemId) {
      return;
    }

    const next = {
      ...previous,
      ...changes,
    };

    if (changes.style) {
      next.style = {
        ...previous.style,
        ...changes.style,
      };
    }

    if (changes.animation) {
      next.animation = {
        ...previous.animation,
        ...changes.animation,
      };
    }

    const params = JSON.parse(JSON.stringify({
      ...options,
      [kind]: next,
    }));

    const effect = {
      params,
      depth: registration.effect.depth,
    };

    session.update(effectId, { effect });
  }, [session]);

  const updateShadow = useCallback(({
    effectId,
    shadowId,
    changes,
  }: UpdateShadowOptions) => {
    updateItem({
      effectId,
      itemId: shadowId,
      kind: 'shadow',
      changes,
    });
  }, [updateItem]);

  const updateText = useCallback(({
    effectId,
    textId,
    changes,
  }: UpdateTextOptions) => {
    updateItem({
      effectId,
      itemId: textId,
      kind: 'text',
      changes,
    });
  }, [updateItem]);

  return {
    effects,
    updateShadow,
    updateText,
  };
};
