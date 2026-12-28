import {
  type MouseEvent,
  type PropsWithChildren,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from 'react';

import classNames from 'classnames';

import { useSegmentSelection } from './PageSegments';
import type { SegmentCallbacks } from './selection';

import * as styles from './Segment.module.scss';

export type SegmentProps = PropsWithChildren & {
  id: string;
  /** Visible label and accessible name of the selection button. */
  label: string;
} & SegmentCallbacks;

const nestedControls = [
  'a[href]',
  'button',
  'input',
  'select',
  'textarea',
  'label',
  'summary',
  'audio',
  'video',
  'iframe',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]',
  '[role="button"]',
  '[role="link"]',
  '[data-book-carousel]',
  '[data-book-segment]',
].join(', ');

const isSegmentSurface = (event: MouseEvent<HTMLDivElement>) => {
  if (event.defaultPrevented) {
    return false;
  }

  for (const node of event.nativeEvent.composedPath()) {
    if (node === event.currentTarget) {
      return true;
    }

    if (node instanceof Element && node.matches(nestedControls)) {
      return false;
    }
  }

  return false;
};

export const Segment = ({
  children,
  id,
  label,
  onEnter,
  onExit,
}: SegmentProps) => {
  const selection = useSegmentSelection();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const callbacks = useRef<SegmentCallbacks>({ onEnter, onExit });
  const activeId = useSyncExternalStore(selection.subscribe, selection.getActiveId, selection.getActiveId);
  const isActive = id === activeId;

  useLayoutEffect(() => {
    callbacks.current = { onEnter, onExit };
  }, [onEnter, onExit]);

  useLayoutEffect(() => {
    const unregister = selection.register(id, () => callbacks.current);
    const container = buttonRef.current?.parentElement;

    return () => {
      const ownerDocument = container?.ownerDocument;
      const isFocusInside = container?.contains(ownerDocument?.activeElement ?? null);
      const narrative = container?.closest<HTMLElement>('#narrative');

      unregister();

      if (isFocusInside && narrative) {
        queueMicrotask(() => {
          if (!container?.isConnected && ownerDocument?.activeElement === ownerDocument?.body) {
            narrative.focus({ preventScroll: true });
          }
        });
      }
    };
  }, [id, selection]);

  const handleSelect = () => selection.select(id);

  const handleSurfaceClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!isSegmentSurface(event)) {
      return;
    }

    const textSelection = event.currentTarget.ownerDocument.getSelection();

    if (textSelection && !textSelection.isCollapsed) {
      return;
    }

    buttonRef.current?.focus({ preventScroll: true });
    handleSelect();
  };

  if (!label.trim()) {
    throw new Error('Segment requires a nonempty selection label');
  }

  const segmentClassNames = classNames(styles.Segment, {
    [styles.isActive]: isActive,
  });

  return (
    <div className={segmentClassNames} data-book-segment={id} onClick={handleSurfaceClick}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.Activation}
        aria-pressed={isActive}
        onClick={handleSelect}
      >
        {label}
      </button>

      {children}
    </div>
  );
};
