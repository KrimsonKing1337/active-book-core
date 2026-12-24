import { useRef } from 'react';

import type {
  ComponentPropsWithRef,
  FocusEvent,
  KeyboardEvent,
  MouseEvent,
  MouseEventHandler,
  ReactNode,
} from 'react';

import classNames from 'classnames';

import styles from './InteractiveText.module.scss';

export type InteractiveTextProps = Omit<
  ComponentPropsWithRef<'span'>,
  'role' | 'tabIndex' | 'onClick' | 'onKeyDown' | 'onKeyUp'
> & {
  /** One label composed of phrasing content, without inner links or controls. */
  children: ReactNode;

  onClick: MouseEventHandler<HTMLSpanElement>;
};

// Native buttons are atomic inline boxes and cannot flow across lines with surrounding text.
export const InteractiveText = ({
  children,
  className,
  onBlur,
  onClick,
  ...attributes
}: InteractiveTextProps) => {
  const isSpacePressed = useRef(false);

  const handleClick = (event: MouseEvent<HTMLSpanElement>) => {
    // Keep the initiating element available for a dialog's return focus.
    event.currentTarget.focus({ preventScroll: true });
    onClick(event);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
    const hasModifier = event.altKey || event.ctrlKey || event.metaKey;

    if (event.defaultPrevented || hasModifier) {
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();

      if (!event.repeat) {
        event.currentTarget.click();
      }
    }

    if (event.key === ' ') {
      event.preventDefault();

      if (!event.repeat) {
        isSpacePressed.current = true;
      }
    }
  };

  const handleKeyUp = (event: KeyboardEvent<HTMLSpanElement>) => {
    if (event.key !== ' ' || !isSpacePressed.current) {
      return;
    }

    isSpacePressed.current = false;

    if (!event.defaultPrevented) {
      event.preventDefault();
      event.currentTarget.click();
    }
  };

  const handleBlur = (event: FocusEvent<HTMLSpanElement>) => {
    isSpacePressed.current = false;
    onBlur?.(event);
  };

  return (
    <span
      {...attributes}
      className={classNames(styles.InteractiveText, className)}
      role="button"
      tabIndex={0}

      onBlur={handleBlur}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
    >
      {children}
    </span>
  );
};
