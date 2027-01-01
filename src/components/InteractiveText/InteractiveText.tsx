import type {
  ComponentPropsWithRef,
  FocusEvent,
  KeyboardEvent,
  MouseEvent,
  MouseEventHandler,
  ReactNode,
} from 'react';

import { useRef } from 'react';

import classNames from 'classnames';

import styles from './InteractiveText.module.scss';

type InteractiveTextPropsOmitted = Omit<
  ComponentPropsWithRef<'span'>,
  | 'role'
  | 'tabIndex'
  | 'onClick'
  | 'onKeyDown'
  | 'onKeyUp'
>;

export type InteractiveTextProps = InteractiveTextPropsOmitted & {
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
  ...attrs
}: InteractiveTextProps) => {
  const isSpacePressed = useRef(false);

  const handleClick = (e: MouseEvent<HTMLSpanElement>) => {
    // Keep the initiating element available for a dialog's return focus.
    e.currentTarget.focus({ preventScroll: true });

    onClick(e);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLSpanElement>) => {
    const hasModifier = e.altKey || e.ctrlKey || e.metaKey;

    if (e.defaultPrevented || hasModifier) {
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();

      if (!e.repeat) {
        e.currentTarget.click();
      }
    }

    if (e.key === ' ') {
      e.preventDefault();

      if (!e.repeat) {
        isSpacePressed.current = true;
      }
    }
  };

  const handleKeyUp = (e: KeyboardEvent<HTMLSpanElement>) => {
    if (e.key !== ' ' || !isSpacePressed.current) {
      return;
    }

    isSpacePressed.current = false;

    if (!e.defaultPrevented) {
      e.preventDefault();
      e.currentTarget.click();
    }
  };

  const handleBlur = (e: FocusEvent<HTMLSpanElement>) => {
    isSpacePressed.current = false;
    onBlur?.(e);
  };

  const interactiveTextClassNames = classNames(styles.InteractiveText, className);

  return (
    <span
      {...attrs}
      role="button"
      tabIndex={0}
      className={interactiveTextClassNames}
      data-book-text-trigger

      onBlur={handleBlur}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
    >
      {children}
    </span>
  );
};
