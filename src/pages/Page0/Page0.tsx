import {
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from 'react';

import { configSelectors } from '@store/config';

import { useDispatch, useSelector } from '@store';
import { mainActions, mainSelectors } from '@store/main';

import { useReaderNavigation } from '@hooks/control/useReaderNavigation';

import { useReaderWindow } from '@components/StoryWindowHost/hooks';
import { activateOnKey } from '@components/ColoredTextTrigger/utils';

import {
  Action,
  WelcomeTour,
  Header,
  Article,
} from '@components';

import { Flags, modalsWereShowed } from '@utils/localStorage/modalsWereShowed';
import { prepareFlashlight, shouldRequestCamera } from '@utils/effects/flashlight';
import { get as localStorageGet } from '@utils/localStorage/localStorage';
import { HowlWrapper } from '@utils/effects/audio/HowlWrapper';

import { CameraNotice } from './components';

import { useCameraNotice } from './hooks';

export type Page0Props = {
  header?: string;
  subHeader?: string;
  showButton?: boolean;
  audioSrcForInit: string;
  Footer?: React.ElementType;
  goCallback?: () => Promise<void> | void;
};

export const Page0 = ({
  header,
  subHeader,
  showButton = true,
  audioSrcForInit,
  Footer,
  goCallback,
}: Page0Props) => {
  const dispatch = useDispatch();

  const { goToPage } = useReaderNavigation();

  const id = useSelector(mainSelectors.id);
  const flashlightEnabled = useSelector(configSelectors.flashlight);
  const isWelcomeTourActiveFromConfig = useSelector(configSelectors.welcomeTour);

  const [lastPage, setLastPage] = useState(0);
  const readingRequest = useRef<AbortController | null>(null);

  const [isWelcomeTourActive, setIsWelcomeTourActive] = useState(false);

  const welcomeWindow = useReaderWindow({
    kind: 'dialog',
    contentId: 'welcome-notice',
    canClose: false,
  });

  const cameraNotice = useCameraNotice();

  // инициализируем аудио. свайп на айфоне не работает, нужен именно тап
  useEffect(() => {
    const handler = () => {
      const howlWrapperInst = new HowlWrapper({
        id: 'init',
        page: 0,
        src: [audioSrcForInit],
        relativeVolume: 0,
      });

      howlWrapperInst.howlInst.once('playerror', () => {
        howlWrapperInst.howlInst.once('unlock', () => {
          howlWrapperInst.howlInst.play();
        });
      });

      howlWrapperInst.play();

      document.removeEventListener('pointerup', handler, true);
      document.removeEventListener('touchend', handler, true);
      document.removeEventListener('click', handler, true);

      dispatch(mainActions.setIsAudioUnlocked(true));
    };

    document.addEventListener('pointerup', handler, { once: true, capture: true });
    document.addEventListener('touchend', handler, { once: true, capture: true });
    document.addEventListener('click', handler, { once: true, capture: true });

    return () => {
      document.removeEventListener('pointerup', handler, true);
      document.removeEventListener('touchend', handler, true);
      document.removeEventListener('click', handler, true);
    };
  }, []);

  useEffect(() => {
    const lastPage = localStorageGet(id, 'lastPage');

    if (!lastPage) {
      return;
    }

    setLastPage(lastPage);
  }, [id]);

  useEffect(() => () => {
    readingRequest.current?.abort();
  }, []);

  const go = async () => {
    readingRequest.current?.abort();

    const request = new AbortController();

    readingRequest.current = request;

    if (flashlightEnabled) {
      await prepareFlashlight(request.signal);
    }

    if (request.signal.aborted) {
      return;
    }

    if (goCallback) {
      await goCallback();
    }

    if (request.signal.aborted) {
      return;
    }

    const pageToGo = lastPage > 0 ? lastPage : 1;

    goToPage(pageToGo);
  };

  const modalConfirmHandler = () => {
    cameraNotice.confirm();

    go();
  };

  const actionClickHandler = () => {
    const isModalWasShowed = modalsWereShowed.get(id, Flags.usingCamera);

    if (isWelcomeTourActiveFromConfig) {
      welcomeWindow.open();

      return;
    }

    const needsCamera = shouldRequestCamera();

    if (flashlightEnabled && needsCamera && !isModalWasShowed) {
      cameraNotice.open();

      return;
    }

    go();
  };

  const actionKeydownHandler = (e: KeyboardEvent<HTMLSpanElement>) => {
    const callback = () => {
      e.currentTarget.click();
    };

    activateOnKey(e, callback);
  };

  const actionLabel = lastPage > 0 ? 'Продолжить читать' : 'Начать читать';

  return (
    <>
      <CameraNotice target={cameraNotice.target} onConfirm={modalConfirmHandler} />

      {header && (
        <Header>
          {header}
        </Header>
      )}

      {subHeader && (
        <Article>
          {subHeader}
        </Article>
      )}

      {showButton && !isWelcomeTourActive && (
        <Action
          role="button"
          tabIndex={0}
          style={{ fontSize: '1.375em' /* 22px */ }}
          fullWidth
          onClick={actionClickHandler}
          onKeyDown={actionKeydownHandler}
        >
          {actionLabel}
        </Action>
      )}

      <WelcomeTour
        isActive={isWelcomeTourActive}
        setIsActive={setIsWelcomeTourActive}
      />

      {Footer && (
        <Footer />
      )}
    </>
  );
};
