import type { CSSProperties } from 'react';

import type { VisualRendererProps } from '@active-book/types';

import classNames from 'classnames';

import { useAnimationPlayback } from '../hooks/useAnimationPlayback';
import { numberParam, stringParam } from '../utils';

import * as styles from './ToolbarDemo.module.scss';

export const ToolbarDemo = (props: VisualRendererProps) => {
  const {
    token,
    playing,
    status,
  } = useAnimationPlayback(props, () => ({ animations: [] }));
  const frame = props.id === 'toolbar-frame';
  const className = classNames({ [styles.Glow]: frame, [styles.Content]: !frame });
  const intensity = numberParam(props.params, { name: 'intensity', fallback: 0.85 });
  let opacityFactor = 0.45;

  if (frame) {
    opacityFactor = 1;
  }

  let playState: 'running' | 'paused' = 'paused';

  if (playing) {
    playState = 'running';
  }

  const style: CSSProperties = {
    color: stringParam(props.params, { name: 'color', fallback: '#b59cff' }),
    opacity: numberParam(props.params, { name: 'opacity', fallback: 1 }) * intensity * opacityFactor,
    animationPlayState: playState,
  };

  return <div
    className={className}
    style={style}
    data-demo-effect={props.id}
    data-token={token}
    data-run-status={status}
  />;
};
