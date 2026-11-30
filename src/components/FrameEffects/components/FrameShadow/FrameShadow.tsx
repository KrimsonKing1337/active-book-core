import type { CSSProperties, RefObject } from 'react';

import classNames from 'classnames';

import type { FrameSide, FrameShadowItem } from '@hooks/effects/frame/@types';


import * as styles from './FrameShadow.module.scss';

export type FrameShadowProps = {
  options: FrameShadowItem;
  elementRef?: RefObject<HTMLDivElement | null>;
  className?: string;
  controlled?: boolean;
};

export const FrameShadow = ({
  options,
  elementRef,
  className,
  controlled = false,
}: FrameShadowProps) => {
  const {
    animation,
    style,
    sides,
    thickness = 30,
  } = options;

  const preset = animation?.preset ?? 'none';
  const isAnimated = preset !== 'none' && (controlled || animation?.playState !== 'stopped');

  const thicknessPx = Math.max(0, thickness);
  const size = `${thicknessPx}px`;

  const color = 'var(--frame-shadow-color, currentColor)';

  const shadows: Record<FrameSide, string> = {
    top: `inset 0 ${size} ${size} -${size} ${color}`,
    right: `inset -${size} 0 ${size} -${size} ${color}`,
    bottom: `inset 0 -${size} ${size} -${size} ${color}`,
    left: `inset ${size} 0 ${size} -${size} ${color}`,
  };

  const boxShadow = sides.map((sideCur) => shadows[sideCur]).join(', ');

  const animationDuration = animation?.duration ?? 1000;
  const animationDelay = animation?.delay ?? 0;
  const animationIterationCount = animation?.iterations ?? 'infinite';

  const shadowStyle: CSSProperties = {
    ...style,
    boxShadow,
    animationDuration: `${animationDuration}ms`,
    animationDelay: `${animationDelay}ms`,
    animationIterationCount,
    animationFillMode: 'forwards',
  };

  if (!controlled && animation?.playState === 'paused') {
    shadowStyle.animationPlayState = 'paused';
  }

  const frameShadowClassNames = classNames({
    [styles.FrameShadow]: true,
    [styles.Pulse]: isAnimated,
  }, className);

  return (
    <div
      ref={elementRef}
      className={frameShadowClassNames}
      style={shadowStyle}
      data-frame-animation={controlled || undefined}
    />
  );
};
