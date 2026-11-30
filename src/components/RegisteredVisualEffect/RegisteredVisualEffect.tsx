import {
  memo,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';

import type {
  VisualEffectInstance,
  VisualPlayback,
  VisualRegionElements,
} from '@active-book/types';

import type { HostVisualEffectDefinition, VisualEffects } from '@controllers/visualEffects';

import {
  BACKGROUND_DEFINITION,
  FEEDBACK_DEFINITION,
  FRAME_DEFINITION,
} from '@controllers/visualEffects/constants';

import { callVisualPlayback } from '@controllers/visualEffects/utils/controllers';

import { PageResourceEnabledContext } from '@hooks/pagePresentation/usePageResource';

import { useStoryRegions } from '@components/StoryRegionsProvider';
import { useBookApplicationSurface } from '@components/BookApplicationSurface';

type RegisteredVisualEffectProps = {
  effect: VisualEffectInstance;
  definition: HostVisualEffectDefinition;
  visualEffects: VisualEffects;
  preparesVisit?: boolean;
};

export const RegisteredVisualEffect = memo(({
  effect,
  definition,
  visualEffects,
  preparesVisit = true,
}: RegisteredVisualEffectProps) => {
  const { id, params } = effect;
  const { Renderer, defaultParams } = definition;
  const { elements } = useStoryRegions();

  const application = useBookApplicationSurface();
  const applicationElement = application?.element ?? null;

  const playbackRef = useRef<VisualPlayback | null>(null);
  const lastPlayback = useRef<VisualPlayback | null>(null);
  const connected = useRef(false);
  const warned = useRef(false);

  const isBuiltin = [
    BACKGROUND_DEFINITION,
    FRAME_DEFINITION,
    FEEDBACK_DEFINITION,
  ].includes(definition.id);

  const warnMissingPlayback = useCallback(() => {
    if (!warned.current) {
      warned.current = true;

      console.warn(`Visual effect "${id}" must expose play, pause and stop through its ref`);
    }
  }, [id]);

  const assignPlayback = useCallback((playback: VisualPlayback | null) => {
    playbackRef.current = null;

    if (!playback) {
      return;
    }

    const hasPlay = typeof playback.play === 'function';
    const hasPause = typeof playback.pause === 'function';
    const hasStop = typeof playback.stop === 'function';
    const hasCompletePlayback = hasPlay && hasPause && hasStop;

    if (!hasCompletePlayback) {
      warnMissingPlayback();

      return;
    }

    playbackRef.current = playback;
    lastPlayback.current = playback;

    visualEffects.tryAutoplay(id);
  }, [
    id,
    visualEffects,
    warnMissingPlayback,
  ]);

  const regions = useMemo<VisualRegionElements>(() => ({
    application: applicationElement,
    story: elements.story ?? null,
    storyViewport: elements.storyViewport ?? null,
    narrativeFrame: elements.narrativeFrame ?? null,
    storyViewportFrame: elements.storyViewportFrame ?? null,
    toolbar: elements.toolbar ?? null,
    toolbarFrame: elements.toolbarFrame ?? null,
    narrativeViewport: elements.narrativeViewport ?? null,
    narrativeContent: elements.narrativeContent ?? null,
  }), [elements, applicationElement]);

  const resolvedParams = useMemo(() => {
    return {
      ...defaultParams,
      ...params,
    };
  }, [defaultParams, params]);

  useLayoutEffect(() => {
    connected.current = true;

    const detach = visualEffects.attachController({
      id,
      readPlayback: () => playbackRef.current,
      expectsPlayback: !isBuiltin,
    });

    if (!isBuiltin && !playbackRef.current) {
      warnMissingPlayback();
    }

    visualEffects.tryAutoplay(id);

    return () => {
      connected.current = false;
      detach();

      // A layout reconnection in StrictMode shares the same mounted renderer.
      queueMicrotask(() => {
        if (connected.current || !lastPlayback.current) {
          return;
        }

        const playback = lastPlayback.current;
        lastPlayback.current = null;

        callVisualPlayback({
          id,
          playback,
          isCurrent: () => false,
        }, 'stop');
      });
    };
  }, [
    id,
    isBuiltin,
    visualEffects,
    warnMissingPlayback,
  ]);

  let ref = null;

  if (definition.id !== FEEDBACK_DEFINITION) {
    ref = assignPlayback;
  }

  return (
    <PageResourceEnabledContext value={preparesVisit}>
      <Renderer
        id={id}
        params={resolvedParams}
        regions={regions}
        ref={ref}
      />
    </PageResourceEnabledContext>
  );
});
