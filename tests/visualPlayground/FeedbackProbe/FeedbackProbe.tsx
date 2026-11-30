import { useImperativeHandle } from 'react';

import type { VisualRendererProps } from '@active-book/types';

import * as styles from './FeedbackProbe.module.scss';

export const FeedbackProbe = ({ ref }: VisualRendererProps) => {
  useImperativeHandle(ref, () => ({
    play: () => {},
    pause: () => {},
    stop: () => {},
  }), []);

  return (
    <div className={styles.Feedback} data-testid="system-feedback-probe">
      SYSTEM
    </div>
  );
};
