import {
  type KeyboardEvent,
  type ChangeEvent,
  type FocusEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import classNames from 'classnames';

import ArrowLeft from '@assets/img/toolbar/i-arrow-left.svg';
import ArrowRight from '@assets/img/toolbar/i-arrow-right.svg';

import { useSelector } from '@store';
import { mainSelectors } from '@store/main';

import { useReaderNavigation } from '@hooks/control/useReaderNavigation';

import { useReaderWindow } from '@components/StoryWindowHost/hooks';
import { useAppMode } from '@components/App/AppModeContext';

// The Toolbar/components barrel re-exports Nav, so importing through it creates a cycle.
import { Item } from '@components/Toolbar/components/Item';

import { Flags, modalsWereShowed } from '@utils/localStorage/modalsWereShowed';

import { SwipeNotice } from './SwipeNotice';

import * as styles from './Nav.module.scss';

export const Nav = () => {
  const appMode = useAppMode();

  const {
    goToPage,
    goPrevPage,
    goNextPage,
  } = useReaderNavigation();

  const presented = useSelector(mainSelectors.isPagePresented);
  const id = useSelector(mainSelectors.id);
  const page = useSelector(mainSelectors.page);
  const pages = useSelector(mainSelectors.pages);

  const [goToWithInputIsHide, setGoToWithInputIsHide] = useState(true);
  const [inputValue, setInputValue] = useState('');

  const inputRef = useRef<HTMLInputElement>(null);
  const pageNumberRef = useRef<HTMLButtonElement>(null);
  const returnToPageNumber = useRef(false);

  const locked = appMode === 'reader' && !presented;

  const modalWindow = useReaderWindow({
    kind: 'dialog',
    contentId: 'swipe-notice',
    canClose: false,
  });

  useLayoutEffect(() => {
    if (!goToWithInputIsHide && !locked) {
      inputRef.current?.focus();

      return;
    }

    if (returnToPageNumber.current && !locked) {
      returnToPageNumber.current = false;

      pageNumberRef.current?.focus({ preventScroll: true });
    }
  }, [goToWithInputIsHide, locked]);

  const modalConfirmHandler = () => {
    modalsWereShowed.set(id, { name: Flags.swipes, value: true });

    modalWindow.close();
  };

  const nextClickHandler = () => {
    if (locked) {
      return;
    }

    if (modalsWereShowed.get(id, Flags.swipes)) {
      goNextPage();
    } else {
      modalWindow.open();
    }
  };

  const closePageInput = () => {
    returnToPageNumber.current = true;

    setGoToWithInputIsHide(true);
  };

  const handleSubmit = (event: ChangeEvent<HTMLFormElement>) => {
    event.preventDefault();

    let pageNumber = parseInt(inputValue);

    if (isNaN(pageNumber) || page === pageNumber) {
      return;
    }

    if (pageNumber > pages) {
      pageNumber = pages;
    }

    closePageInput();
    goToPage(pageNumber);
  };

  const handleInputGroupBlur = (event: FocusEvent<HTMLFormElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setGoToWithInputIsHide(true);
    }
  };

  const handleInputGroupKey = (e: KeyboardEvent<HTMLFormElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();

      closePageInput();
    }
  };

  const goToWithArrowsClassNames = classNames(styles.GoToWithArrows, {
    [styles.isHide]: !goToWithInputIsHide,
  });

  const goToWithInputClassNames = classNames(styles.GoToWithArrows, {
    [styles.isHide]: goToWithInputIsHide,
  });

  const goToButtonsAreInert = locked || !goToWithInputIsHide;
  const goToFormIsInert = locked || goToWithInputIsHide;

  return (
    <>
      <SwipeNotice
        target={modalWindow.target}
        onConfirm={modalConfirmHandler}
        onCancel={modalWindow.close}
      />

      <div className={goToWithArrowsClassNames} inert={goToButtonsAreInert}>
        <Item aria-label="Предыдущая страница" onClick={() => goPrevPage()}>
          <ArrowLeft aria-hidden="true" />
        </Item>

        <button
          ref={pageNumberRef}
          className={styles.PageNumber}
          type="button"
          aria-label={`Перейти к странице. Страница ${page} из ${pages}`}
          onClick={() => setGoToWithInputIsHide(false)}
        >
          {page} из {pages}
        </button>

        <Item aria-label="Следующая страница" onClick={nextClickHandler}>
          <ArrowRight aria-hidden="true" />
        </Item>
      </div>

      <form
        className={goToWithInputClassNames}
        inert={goToFormIsInert}
        noValidate

        onBlur={handleInputGroupBlur}
        onKeyDown={handleInputGroupKey}
        onSubmit={handleSubmit}
      >
        <div className={styles.WrapperInput}>
          <input
            ref={inputRef}
            aria-label="Номер страницы"
            className={styles.Input}
            type="number"
            min="0"
            inputMode="numeric"
            value={inputValue}
            placeholder={page.toString()}
            onChange={(e) => setInputValue(e.target.value)}
          />
        </div>

        <button className={styles.Button} type="submit">
          Перейти
        </button>
      </form>
    </>
  );
};
