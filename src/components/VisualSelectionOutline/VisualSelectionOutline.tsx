import { useLayoutEffect, useState } from 'react';

import { createPortal } from 'react-dom';

import type { VisualSurfaceItem } from '@components/VisualSurfaces';

import { useStoryRegions } from '@components/StoryRegionsProvider';
import { useBookApplicationSurface } from '@components/BookApplicationSurface/context';

import { readLocalBorderBox } from './utils';

import * as styles from './VisualSelectionOutline.module.scss';

type Outline = {
  left: number;
  top: number;
  width: number;
  height: number;
  borderRadius: string;
};

type VisualSelectionOutlineProps = {
  item?: VisualSurfaceItem;
};

/** Only the selected DOM element and its clipping/positioning containers are measured. */
export const VisualSelectionOutline = ({ item }: VisualSelectionOutlineProps) => {
  const application = useBookApplicationSurface();
  const { elements } = useStoryRegions();

  const [outline, setOutline] = useState<Outline | null>(null);

  const region = item?.placement.region;
  const element = region === 'application' ? application?.element : elements[region ?? 'story'];
  const root = application?.element ?? elements.story;
  const selectionHost = application?.hosts.selection ?? elements.story;

  const hidden = !item || item.hidden;

  const scrollViewPort = elements.narrativeViewport;

  useLayoutEffect(() => {
    if (hidden || !element || !root || !selectionHost) {
      setOutline(null);

      return;
    }

    let frame: number | null = null;
    let observedRootSize: ResizeObserverSize | undefined;

    const measure = () => {
      frame = null;

      if (element.getClientRects().length === 0) {
        setOutline(null);

        return;
      }

      const bounds = element.getBoundingClientRect();
      const rootBounds = root.getBoundingClientRect();
      const rootStyle = getComputedStyle(root);
      const localSize = readLocalBorderBox(rootStyle, observedRootSize);
      const hasLocalArea = localSize.width > 0 && localSize.height > 0;

      if (!hasLocalArea || !rootBounds.width || !rootBounds.height) {
        setOutline(null);

        return;
      }

      // The observed border box is in layout coordinates. The DOM rectangle includes the embed scale.
      const scaleX = rootBounds.width / localSize.width;
      const scaleY = rootBounds.height / localSize.height;
      const hostBounds = selectionHost.getBoundingClientRect();
      let originX = hostBounds.left;
      let originY = hostBounds.top;

      if (selectionHost === root) {
        // With no application host, the padding edge of the story is the positioning origin.
        originX += parseFloat(rootStyle.borderLeftWidth) * scaleX;
        originY += parseFloat(rootStyle.borderTopWidth) * scaleY;
      }

      let left = bounds.left;
      let top = bounds.top;
      let right = bounds.right;
      let bottom = bounds.bottom;

      if (region === 'narrativeContent' && scrollViewPort) {
        const clip = scrollViewPort.getBoundingClientRect();

        left = Math.max(left, clip.left);
        top = Math.max(top, clip.top);
        right = Math.min(right, clip.right);
        bottom = Math.min(bottom, clip.bottom);
      }

      setOutline({
        left: (left - originX) / scaleX,
        top: (top - originY) / scaleY,
        width: Math.max(0, right - left) / scaleX,
        height: Math.max(0, bottom - top) / scaleY,
        borderRadius: getComputedStyle(element).borderRadius,
      });
    };

    const schedule = () => {
      frame ??= requestAnimationFrame(measure);
    };

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === root) {
          observedRootSize = entry.borderBoxSize[0];
        }
      }

      schedule();
    });

    observer.observe(root, { box: 'border-box' });

    if (element !== root) {
      observer.observe(element, { box: 'border-box' });
    }

    if (region === 'narrativeContent' && scrollViewPort) {
      observer.observe(scrollViewPort, { box: 'border-box' });
    }

    root.addEventListener('scroll', schedule, true);
    window.addEventListener('resize', schedule);

    measure();

    return () => {
      observer.disconnect();

      root.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);

      if (frame !== null) {
        cancelAnimationFrame(frame);
      }
    };
  }, [
    element,
    root,
    selectionHost,
    scrollViewPort,
    region,
    hidden,
    item,
  ]);

  if (hidden || !outline || !selectionHost || !item) {
    return null;
  }

  return createPortal(
    <div
      className={styles.Outline}
      style={outline}
      data-visual-selection={item.id}
      aria-hidden="true"
      inert
    />,
    selectionHost,
  );
};
