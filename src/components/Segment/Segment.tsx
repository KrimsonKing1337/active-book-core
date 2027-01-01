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

export type SegmentProps = PropsWithChildren & SegmentCallbacks & {
  id: string;
  /** Accessible name of the selection button and its label when shown. */
  label: string;
  hideLabel?: boolean;
};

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

const isSegmentSurface = (e: MouseEvent<HTMLDivElement>) => {
  if (e.defaultPrevented) {
    return false;
  }

  for (const nodeCur of e.nativeEvent.composedPath()) {
    if (nodeCur === e.currentTarget) {
      return true;
    }

    if (nodeCur instanceof Element && nodeCur.matches(nestedControls)) {
      return false;
    }
  }

  return false;
};

export const Segment = ({
  children,
  id,
  label,
  hideLabel = false,
  onEnter,
  onExit,
}: SegmentProps) => {
  const selection = useSegmentSelection();
  const activeId = useSyncExternalStore(selection.subscribe, selection.getActiveId, selection.getActiveId);

  const buttonRef = useRef<HTMLButtonElement>(null);
  const callbacks = useRef<SegmentCallbacks>({ onEnter, onExit });

  const isActive = id === activeId;

  useLayoutEffect(() => {
    callbacks.current = { onEnter, onExit };
  }, [onEnter, onExit]);

  useLayoutEffect(() => {
    const unregister = selection.register(id, () => {
      return callbacks.current;
    });

    const container = buttonRef.current?.parentElement;

    return () => {
      const ownerDocument = container?.ownerDocument;
      const activeElement = ownerDocument?.activeElement ?? null;

      const isFocusInside = container?.contains(activeElement);
      const narrativeElement = container?.closest<HTMLElement>('#narrative');

      unregister();

      if (isFocusInside && narrativeElement) {
        queueMicrotask(() => {
          const activeElementIsBody = ownerDocument?.activeElement === ownerDocument?.body;

          if (!container?.isConnected && activeElementIsBody) {
            narrativeElement.focus({ preventScroll: true });
          }
        });
      }
    };
  }, [id, selection]);

  const handleSelect = () => {
    selection.select(id);
  };

  const handleClickCapture = (e: MouseEvent<HTMLDivElement>) => {
    if (selection.getActiveId() === id || !(e.target instanceof Element)) {
      return;
    }

    const trigger = e.target.closest<HTMLElement>('[data-book-text-trigger]');

    if (trigger?.closest('[data-book-segment]') !== e.currentTarget) {
      return;
    }

    e.preventDefault();
    e.stopPropagation();

    trigger.focus({ preventScroll: true });

    handleSelect();
  };

  const handleSurfaceClick = (e: MouseEvent<HTMLDivElement>) => {
    if (!isSegmentSurface(e)) {
      return;
    }

    const textSelection = e.currentTarget.ownerDocument.getSelection();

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

  const activationClassNames = classNames(styles.Activation, {
    [styles.HiddenActivation]: hideLabel,
  });

  const buttonLabel = hideLabel ? null : label;

  return (
    <div
      className={segmentClassNames}
      data-book-segment={id}
      onClickCapture={handleClickCapture}
      onClick={handleSurfaceClick}
    >
      <button
        ref={buttonRef}
        type="button"
        className={activationClassNames}
        aria-label={label}
        aria-pressed={isActive}
        onClick={handleSelect}
      >
        {buttonLabel}
      </button>

      {children}
    </div>
  );
};
