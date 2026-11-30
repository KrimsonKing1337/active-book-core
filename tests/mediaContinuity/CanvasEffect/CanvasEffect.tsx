import { useLayoutEffect, useRef } from 'react';

import type { VisualRendererProps } from '@active-book/types';

import { useFixtureCssPlayback } from '../../fixtureCssPlayback';

import * as styles from './CanvasEffect.module.scss';

export const CanvasEffect = ({ ref }: VisualRendererProps) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  useFixtureCssPlayback(ref, surface);

  useLayoutEffect(() => {
    const context = canvas.current!.getContext('2d')!;
    context.fillStyle = '#55ddaa';
    context.fillRect(0, 0, 64, 64);
  }, []);

  return (
    <div ref={surface} className={styles.Probe} data-css-range>
      <canvas ref={canvas} width={64} height={64} />
    </div>
  );
};
