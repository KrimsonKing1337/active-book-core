import type { PropsWithChildren } from 'react';
import {
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';

import * as styles from './Spoiler.module.scss';

export type SpoilerProps = React.HTMLAttributes<HTMLDivElement> & {
  label?: string;
  isOpenDefault?: boolean;
  needToSetHeight?: boolean;
  setNeedToSetHeightToFalse?: () => void;
};

export const Spoiler = ({
  children,
  label,
  isOpenDefault = false,
  needToSetHeight = false,
  setNeedToSetHeightToFalse = () => {},
  ...rest
}: PropsWithChildren<SpoilerProps>) => {
  const [isOpen, setIsOpen] = useState(isOpenDefault);

  useEffect(() => {
    setIsOpen(isOpenDefault);
  }, [isOpenDefault]);

  const contentRef = useRef<HTMLDivElement>(null);
  const contentId = useId();

  const buttonText = isOpen ? 'Закрыть' : 'Раскрыть';
  const buttonLabel = label ? label : buttonText;

  // const childrenIsText = typeof children === 'string';

  const setHeight = (isOpen: boolean) => {
    const contentElement = contentRef.current;

    if (!contentElement) {
      return;
    }

    if (!isOpen) {
      contentElement.style.height = '0';

      return;
    }

    const contentHeight = contentElement.firstElementChild?.scrollHeight;

    contentElement.style.height = `${contentHeight}px`;
  };

  useEffect(() => {
    setHeight(isOpen);
  }, [isOpen]);

  useEffect(() => {
    if (!needToSetHeight) {
      return;
    }

    setHeight(isOpen);
    setNeedToSetHeightToFalse();
  }, [isOpen, needToSetHeight]);

  const buttonClickHandler = () => {
    const contentElement = contentRef.current;

    if (!contentElement) {
      return;
    }

    setIsOpen(!isOpen);
  };

  return (
    <div className={styles.Spoiler} {...rest}>
      <button
        className={styles.Button}
        type="button"
        aria-expanded={isOpen}
        aria-controls={contentId}
        onClick={buttonClickHandler}
      >
        {buttonLabel}
      </button>

      <div
        id={contentId}
        className={styles.Content}
        ref={contentRef}
        inert={!isOpen}
      >
        <div>{children}</div>
      </div>
    </div>
  );
};
