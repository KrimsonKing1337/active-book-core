import { type CSSProperties, useRef } from 'react';

import type { VisualRendererProps } from '@active-book/types';

import { startCssAnimation } from '../hooks/startCssAnimation';

import { useAnimationPlayback } from '../hooks/useAnimationPlayback';
import { numberParam, stringParam } from '../utils';

import * as styles from './Smoke.module.scss';

export const Smoke = (props: VisualRendererProps) => {
  const cloudRef = useRef<HTMLDivElement>(null);
  const { token,playing } = useAnimationPlayback(props, () => {
    const cloud = cloudRef.current;

    if (!cloud) {
      throw new Error('Smoke cloud is not attached');
    }

    const effect = startCssAnimation({
      node: cloud,
      className: styles.Fade,
      duration: numberParam(props.params, { name: 'duration', fallback: 2000 }),
    });

    return { animations: [effect.animation], cleanup: effect.cleanup };
  });
  const count = Math.round(6 + numberParam(props.params, { name: 'intensity', fallback: 0.8 }) * 20);
  const duration = 2500 / numberParam(props.params, { name: 'speed', fallback: 1 });
  const particles = Array.from({ length: count }, (_, index) => index);
  const style: CSSProperties = {
    color: stringParam(props.params, { name: 'color', fallback: '#c8d9e9' }),
    opacity: numberParam(props.params, { name: 'opacity', fallback: 1 }),
  };

  let playState = 'paused';

  if (playing) {
    playState = 'running';
  }

  return (
    <div
      className={styles.Smoke}
      style={style}
      data-demo-effect={props.id}
      data-token={token}
    >
      <div ref={cloudRef} className={styles.Cloud}>
        {particles.map((particleCur) => {
          let driftDirection = 1;

          if (particleCur % 2 === 0) {
            driftDirection = -1;
          }

          const particleStyle = {
            left: `${12 + (particleCur * 37) % 77}%`,
            '--drift': `${driftDirection * (90 + particleCur * 7)}px`,
            '--rise': `${250 + particleCur * 19}px`,
            animationDuration: `${duration * (0.7 + (particleCur % 5) * 0.15)}ms`,
            animationDelay: `${-particleCur * duration / count}ms`,
            animationPlayState: playState,
          } as CSSProperties;

          return <i key={particleCur} className={styles.Puff} style={particleStyle} />;
        })}
      </div>
    </div>
  );
};
