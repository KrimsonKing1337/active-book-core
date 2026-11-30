import { type PropsWithChildren, useRef } from 'react';

import type { JsonObject, VisualRendererProps } from '@active-book/types';

import type { FrameEffect } from '@hooks/effects/frame/@types';

import { useAppMode } from '@components/App/AppModeContext';

import { FrameElement } from '../FrameElement';
import { FrameShadow } from '../FrameShadow';
import { Police, Caramelldansen } from '../FrameShadow/presets';
import { FrameText } from '../FrameText';

import { useFramePlayback } from './playback';

import * as styles from '../../FrameEffects.module.scss';

type FrameParams = JsonObject & Omit<FrameEffect, 'id'>;

export type FrameRendererProps = PropsWithChildren & Omit<VisualRendererProps, 'ref'> & {
  ref?: VisualRendererProps['ref'];
};

export const FrameRenderer = ({
  id,
  params,
  children,
  ref,
}: FrameRendererProps) => {
  const options = params as FrameParams;

  const {
    kind,
    shadow,
    text,
    style,
  } = options;

  const isEditor = useAppMode() === 'editor';

  const shadowPreset = shadow?.animation?.preset ?? 'none';
  const textPreset = text?.animation?.preset ?? 'scroll';
  const animatedShadow = kind === 'shadow' && !!shadow && shadowPreset !== 'none';
  const animatedText = kind === 'text' && !!text && textPreset !== 'none';
  const controlled = !!ref && (animatedShadow || animatedText);
  const readerControlled = controlled && !isEditor;

  const elementRef = useRef<HTMLDivElement>(null);

  let playbackRef = null;
  let initialPlayback: 'stopped' | undefined;

  if (controlled) {
    playbackRef = ref;
  }

  if (readerControlled) {
    initialPlayback = 'stopped';
  }

  useFramePlayback(elementRef, playbackRef);

  const wrapperStyle = { ...style };
  delete wrapperStyle.zIndex;

  let ShadowComponent = FrameShadow;

  if (shadow?.animation?.preset === 'police') {
    ShadowComponent = Police;
  } else if (shadow?.animation?.preset === 'caramel') {
    ShadowComponent = Caramelldansen;
  }

  const showShadow = kind === 'shadow' && shadow;
  const showText = kind === 'text' && text;

  return (
    <div
      ref={elementRef}
      data-frame-playback={initialPlayback}
      data-effect-id={id}
      style={wrapperStyle}
      className={styles.EffectWrapper}
    >
      {showShadow && (
        <FrameElement {...shadow}>
          <ShadowComponent options={shadow} controlled={controlled} />
        </FrameElement>
      )}

      {showText && (
        <FrameElement {...text}>
          <FrameText animation={text.animation} style={text.style} controlled={controlled}>
            <span>
              {text.leftText}
            </span>

            <span>
              {text.rightText}
            </span>
          </FrameText>
        </FrameElement>
      )}

      {kind === 'component' && (
        children
      )}
    </div>
  );
};
