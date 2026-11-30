import {
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';

import type { VisualEffectRegistration } from '@active-book/types';

import { isVisualEffectActive, type VisualEffects } from '@controllers/visualEffects';

import {
  BookPresentationContext,
  useCanStartPageEffects,
  usePageVisit,
} from '@hooks/pagePresentation/context';

import type { VisualSurfaceItem } from '@components/VisualSurfaces';
import { RegisteredVisualEffect } from '@components/RegisteredVisualEffect';
import { useAppMode } from '@components/App/AppModeContext';

export type VisualEffectSurfacesOptions = {
  visualEffects?: VisualEffects;
  page: number;
  hiddenVisualEffects: readonly string[];
};

const emptySnapshot: readonly VisualEffectRegistration[] = [];

const readEmptySnapshot = () => emptySnapshot;
const readNoPages = () => 0;
const subscribeEmpty = () => () => {};

type LastPresented = {
  visualEffects: VisualEffects;
  sessionId: string;
  page: number;
};

export const useVisualEffectSurfaces = ({
  visualEffects,
  page,
  hiddenVisualEffects,
}: VisualEffectSurfacesOptions) => {
  const visualEffectsSubscribe = visualEffects?.subscribe ?? subscribeEmpty;
  const visualEffectsSnapshot = visualEffects?.getSnapshot ?? readEmptySnapshot;
  const visualEffectsPageCount = visualEffects?.getPageCount ?? readNoPages;

  const registrations = useSyncExternalStore(
    visualEffectsSubscribe,
    visualEffectsSnapshot,
    visualEffectsSnapshot,
  );

  const pages = useSyncExternalStore(
    visualEffectsSubscribe,
    visualEffectsPageCount,
    visualEffectsPageCount,
  );

  useLayoutEffect(() => {
    return visualEffects?.connectHost();
  }, [visualEffects]);

  const editor = useAppMode() === 'editor';

  const sessionId = useContext(BookPresentationContext);

  const visit = usePageVisit();
  const canStart = useCanStartPageEffects();

  const lastPresented = useRef<LastPresented | null>(null);

  const visitId = visit?.id ?? page;
  const presented = !sessionId || (visit !== null && visit.presentedAt !== null);
  const retained = lastPresented.current;

  let retainedPage = 0;

  const canRetainPreviousPage = !editor && !presented;
  const hasSameSession = retained?.visualEffects === visualEffects && retained?.sessionId === sessionId;

  if (canRetainPreviousPage && hasSameSession) {
    retainedPage = retained?.page ?? 0;
  }

  const destination = useMemo(() => {
    if (page < 1 || page > pages) {
      return [];
    }

    return registrations.filter((registrationCur) => {
      return isVisualEffectActive(registrationCur.lifetime, page);
    });
  }, [
    registrations,
    page,
    pages,
  ]);

  const active = useMemo(() => {
    if (retainedPage < 1 || retainedPage > pages) {
      return destination;
    }

    const targetIds = new Set(destination.map(({ effect }) => effect.id));

    const previous = registrations.filter(({ effect, lifetime }) => {
      return !targetIds.has(effect.id) && isVisualEffectActive(lifetime, retainedPage);
    });

    return [...destination, ...previous];
  }, [
    registrations,
    destination,
    retainedPage,
    pages,
  ]);

  useLayoutEffect(() => {
    if (!visualEffects) {
      return;
    }

    visualEffects.prepareVisit(visitId);

    const activeIds = active.map(({ effect }) => effect.id);
    const activeIdSet = new Set(activeIds);

    visualEffects.runs.retainActive(activeIdSet);

    if (!presented || !canStart()) {
      return;
    }

    if (sessionId) {
      lastPresented.current = {
        visualEffects,
        sessionId,
        page,
      };
    }

    const effects = destination.map(({ effect }) => effect);

    visualEffects.present({
      visitId,
      canStart,
      editor,
      effects,
    });
  }, [
    active,
    canStart,
    destination,
    editor,
    page,
    presented,
    sessionId,
    visitId,
    visualEffects,
  ]);

  return useMemo<VisualSurfaceItem[]>(() => {
    if (!visualEffects) {
      return [];
    }

    const destinationIds = destination.map(({ effect }) => effect.id);
    const destinationIdsSet = new Set(destinationIds);

    return active.map(({ effect }) => {
      const {
        definitionId,
        visibility,
        depth: effectDepth,
        id,
        placement,
      } = effect;

      const generation = visualEffects.getGeneration(id);
      const definition = visualEffects.getDefinition(definitionId);

      let depth: VisualSurfaceItem['depth'] = effectDepth;

      if (definition.systemFeedback) {
        depth = {
          plane: 'systemFeedback',
          order: effectDepth.order ?? 0,
        };
      }

      const preparesVisit = destinationIdsSet.has(id);

      const content = (
        <RegisteredVisualEffect
          key={generation}
          effect={effect}
          definition={definition}
          visualEffects={visualEffects}
          preparesVisit={preparesVisit}
        />
      );

      const isHidden = hiddenVisualEffects.includes(id);

      return {
        id,
        placement,
        visibility,
        depth,
        content,
        hidden: isHidden,
        generation,
      };
    });
  }, [
    active,
    destination,
    visualEffects,
    hiddenVisualEffects,
  ]);
};
