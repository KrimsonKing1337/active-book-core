import type { VisualRendererProps } from '@active-book/types';

import { FrameRenderer } from '@components/FrameEffects/components/FrameRenderer';

import { useAnimationPlayback } from '../hooks/useAnimationPlayback';
import { numberParam, stringParam } from '../utils';

import * as styles from './FrameDemo.module.scss';

export const FrameDemo = (props: VisualRendererProps) => {
  const {
    status,
    token,
    playing,
    active,
  } = useAnimationPlayback(props, () => ({ animations: [] }));
  const duration = numberParam(props.params, { name: 'duration', fallback: 2000 });
  const color = stringParam(props.params, { name: 'color', fallback: '#70d9c5' });
  const position = stringParam(props.params, { name: 'frameAnchor', fallback: 'top-left' });
  const offsetX = `${numberParam(props.params, { name: 'offsetX', fallback: 0 })}px`;
  let playState = 'paused';

  if (playing) {
    playState = 'running';
  }
  let framePreset = 'none';

  if (active) {
    framePreset = stringParam(props.params, { name: 'framePreset', fallback: 'pulse' });
  }

  const animation = {
    preset: framePreset,
    duration,
    playState,
  };
  let textPreset = 'none';

  if (active) {
    textPreset = 'scroll';
  }

  const shadowParams = {
    kind: 'shadow',
    shadow: {
      id: 'playground-shadow',
      sides: [
        'top',
        'right',
        'bottom',
        'left',
      ],
      thickness: 45,
      position,
      offsetX,
      style: { color, opacity: numberParam(props.params, { name: 'intensity', fallback: 0.8 }) },
      animation,
    },
  };
  const textParams = {
    kind: 'text',
    text: {
      id: 'playground-text',
      leftText: '✦ ПАМЯТЬ МОРЯ ✦',
      rightText: '✦ СЛЕДУЙТЕ ЗА СВЕТОМ ✦',
      position,
      offsetX,
      style: { color: '#f5deb1' },
      animation: {
        preset: textPreset,
        duration: duration * 4,
        playState,
      },
    },
  };

  return (
    <div
      className={styles.Frame}
      style={{ opacity: numberParam(props.params, { name: 'opacity', fallback: 1 }) }}
      data-demo-effect={props.id}
      data-token={token}
      data-run-status={status}
    >
      <FrameRenderer
        id={props.id}
        regions={props.regions}
        params={shadowParams}
      />

      <FrameRenderer
        id={`${props.id}-text`}
        regions={props.regions}
        params={textParams}
      />
    </div>
  );
};
