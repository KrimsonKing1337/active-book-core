import { useCallback, useId } from 'react';

import type { EffectLifetime } from '@active-book/types';

import { usePulseFeedback } from '@controllers/hardwareEffects/hooks/usePulseFeedback';

import type { FrameEffect, FrameShadowItem } from '@hooks/effects/frame/@types';
import { useFrameEffect, useFrameEffects } from '@hooks/effects/frame';

import { useAppMode } from '@components/App/AppModeContext';

import { getVibrationStopSignal } from '@utils/effects/vibration';

const MIN_PREVIEW_DURATION = 15;

export const useVibrationPreview = (lifetime?: EffectLifetime) => {
  const { updateShadow } = useFrameEffects();

  const appMode = useAppMode();

  const generatedId = useId();
  const effectId = `vibration-preview-${generatedId}`;
  const shadowId = 'feedback';

  const shadow: FrameShadowItem = {
    id: shadowId,
    hidden: true,
    sides: ['left', 'right'],
    thickness: 35,
    style: { color: '#bb89ff' },
  };

  let effect: FrameEffect | null = null;

  if (appMode === 'editor') {
    effect = {
      id: effectId,
      kind: 'shadow',
      layer: 'overlay',
      shadow,
    };
  }

  useFrameEffect(effect, lifetime);

  const setVisible = useCallback((visible: boolean) => {
    updateShadow({
      effectId,
      shadowId,
      changes: { hidden: !visible },
    });
  }, [updateShadow, effectId]);

  const { start: show, stop } = usePulseFeedback(setVisible);

  const start = useCallback((duration: number) => {
    if (appMode !== 'editor') {
      return;
    }

    const hasValidDuration = Number.isFinite(duration) && duration > 0;

    if (!hasValidDuration) {
      return;
    }

    void show({
      duration: Math.max(duration, MIN_PREVIEW_DURATION),
      signal: getVibrationStopSignal(),
    });
  }, [appMode, show]);

  return { start, stop };
};
