import type { HTMLAttributes, PropsWithChildren } from 'react';

import {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
} from 'react';

import classNames from 'classnames';

import { useStore } from '@store';

import { useAppMode } from '@components/App/AppModeContext';
import { StoryWindowSessionContext } from '@components/StoryWindowHost/context';

import * as styles from './Overflow.module.scss';

export type OverflowProps = HTMLAttributes<HTMLDivElement> & PropsWithChildren & {
  isOpen: boolean;
  onClose: () => void;
};

export const Overflow = ({
  children,
  isOpen,
  className = '',
  onClose,
  ...etc
}: OverflowProps) => {
  const store = useStore();

  const appMode = useAppMode();
  const sessionId = useContext(StoryWindowSessionContext);

  const overflowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen || appMode !== 'reader') {
      return;
    }

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        onClose();
      }
    };

    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('keydown', handleEscape);
    };
  }, [
    appMode,
    isOpen,
    onClose,
  ]);

  useLayoutEffect(() => {
    const panel = overflowRef.current;

    if (!panel || !isOpen || appMode !== 'reader') {
      return;
    }

    const opener = document.activeElement;

    panel.focus({ preventScroll: true });

    return () => {
      const { windows } = store.getState();

      if (windows.sessionId !== sessionId || windows.activeWindow) {
        return;
      }

      const focused = document.activeElement;

      if (focused && focused !== document.body && !panel.contains(focused)) {
        return;
      }

      const hasOpener = opener instanceof HTMLElement
        && opener !== document.body
        && opener !== document.documentElement;

      if (hasOpener && opener.isConnected && !opener.closest('[inert]')) {
        opener.focus({ preventScroll: true });

        if (document.activeElement === opener) {
          return;
        }
      }

      document.getElementById('narrative')?.focus({ preventScroll: true });
    };
  }, [
    appMode,
    isOpen,
    sessionId,
    store,
  ]);

  const overflowClassNames = classNames({
    [styles.Overflow]: true,
    [styles.isOpen]: isOpen,
    [className]: !!className,
  });

  return (
    <div
      ref={overflowRef}
      className={overflowClassNames}
      {...etc}
      tabIndex={-1}
      inert={!isOpen}
      data-book-window-open={isOpen}
    >
      {children}
    </div>
  );
};
