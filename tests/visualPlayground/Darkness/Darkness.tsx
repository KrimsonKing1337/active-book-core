import type { CSSProperties } from 'react';

import {
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';

import type { VisualRendererProps } from '@active-book/types';


import { useStoryRegions } from '@components/StoryRegionsProvider';

import { startCssAnimation } from '../hooks/startCssAnimation';

import { useAnimationPlayback } from '../hooks/useAnimationPlayback';
import { useRelativeOrigin } from '../hooks/useRelativeOrigin';
import { numberParam, stringParam } from '../utils';

import * as styles from './Darkness.module.scss';

export const Darkness = (props: VisualRendererProps) => {
  const nodeRef = useRef<HTMLDivElement>(null);
  const animationRef = useRef<Animation | null>(null);
  const { elements } = useStoryRegions();
  const { params, id } = props;
  const direction = stringParam(params, { name: 'direction', fallback: 'grow' });
  const edges = params.edges === true;
  const origin = useRelativeOrigin({
    enabled: !edges,
    source: elements.narrativeFrame,
    target: nodeRef,
    x: numberParam(params, { name: 'originX', fallback: 50 }) / 100,
    y: numberParam(params, { name: 'originY', fallback: 50 }) / 100,
  });
  const center = `${origin.x}px ${origin.y}px`;
  const full = `circle(${origin.radius}px at ${center})`;
  const empty = `circle(0px at ${center})`;
  const keyframes = useMemo<Keyframe[]>(() => {
    if (direction === 'shrink') {
      return [{ clipPath: full }, { clipPath: empty }];
    }

    if (direction === 'reveal') {
      return [{ '--lab-hole': '0px' }, { '--lab-hole': `${origin.radius + 1}px` }];
    }


    return [{ clipPath: empty }, { clipPath: full }];
  }, [
    full,
    empty,
    origin.radius,
    direction,
  ]);

  const {
    token,
    active,
    status,
  } = useAnimationPlayback(props, () => {
    const node = nodeRef.current;

    if (!node) {
      throw new Error('Darkness surface is not attached');
    }

    if (edges) {
      animationRef.current = null;
      const effect = startCssAnimation({
        node,
        className: styles.Edges,
        duration: numberParam(params, { name: 'duration', fallback: 2000 }),
      });

      return { animations: [effect.animation], cleanup: effect.cleanup };
    }

    const animation = node.animate(keyframes, {
      duration: numberParam(params, { name: 'duration', fallback: 2000 }),
      fill: 'both',
      easing: 'linear',
    });
    animationRef.current = animation;

    return { animations: [animation] };
  });

  useLayoutEffect(() => {
    const effect = animationRef.current?.effect;

    if (effect instanceof KeyframeEffect) {
      effect.setKeyframes(keyframes);
    }
  }, [keyframes]);

  let maskImage: string | undefined;

  if (direction === 'reveal') {
    maskImage = `radial-gradient(circle at ${center}, transparent var(--lab-hole), black calc(var(--lab-hole) + 1px))`;
  } else if (edges) {
    maskImage = 'radial-gradient(ellipse closest-side, transparent var(--lab-edge), black calc(var(--lab-edge) + 1%))';
  }

  let visibility: 'visible' | 'hidden' = 'hidden';

  if (active) {
    visibility = 'visible';
  }

  const style: CSSProperties = {
    backgroundColor: stringParam(params, { name: 'color', fallback: '#11131f' }),
    opacity: numberParam(params, { name: 'intensity', fallback: 1 }) * numberParam(
      params,
      { name: 'opacity', fallback: 1 },
    ),
    maskImage,
    visibility,
  };

  return (
    <div
      ref={nodeRef}
      className={styles.Darkness}
      style={style}
      data-demo-effect={id}
      data-token={token}
      data-run-status={status}
    />
  );
};
