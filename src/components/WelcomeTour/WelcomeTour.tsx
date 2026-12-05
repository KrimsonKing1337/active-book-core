import { useEffect, useState } from 'react';

import { toast } from 'react-toastify';

import { useDispatch } from '@store';
import { configActions } from '@store/config';

import { useVibration } from '@hooks/effects/vibration';

import { useReaderWindow } from '@components/StoryWindowHost/hooks';

// The @components barrel re-exports WelcomeTour, so importing through it creates a cycle.
import { Action } from '@components/ColoredTextTrigger/Action';
// The @components barrel re-exports WelcomeTour, so importing through it creates a cycle.
import { Button } from '@components/Button';
// The @components barrel re-exports WelcomeTour, so importing through it creates a cycle.
import { P } from '@components/Typography/P';

import { Segments } from './components';
import { WelcomeNotice } from './WelcomeNotice';

import {
  getWelcomeTourTextById,
  removeHighLight,
  setHighLight,
} from './utils';

import * as styles from './WelcomeTour.module.scss';

export type WelcomeTourProps = {
  isActive: boolean;
  setIsActive: (isActive: boolean) => void;
};

const elementsIdsArray = [
  'action',
  'segments',
  'bookmarks',
  'navigation',
  'font',
  'config',
];

export const WelcomeTour = ({
  isActive,
  setIsActive,
}: WelcomeTourProps) => {
  const dispatch = useDispatch();

  const modalWindow = useReaderWindow({
    kind: 'dialog',
    contentId: 'welcome-notice',
    canClose: false,
  });

  const { vibrationOn } = useVibration();

  const [idIndex, setIdIndex] = useState(0);
  const [nextButtonLabel, setNextButtonLabel] = useState('Далее');

  useEffect(() => {
    if (!isActive) {
      removeHighLight();

      return;
    }

    setHighLight('action');
  }, [isActive]);

  const actionClickHandler = () => {
    vibrationOn(500);

    toast.success('Отлично!');
  };

  const nextButtonClickHandler = () => {
    removeHighLight();

    if (idIndex === elementsIdsArray.length - 2) {
      setNextButtonLabel('Закончить знакомство');
    }

    if (idIndex === elementsIdsArray.length - 1) {
      setIsActive(false);

      dispatch(configActions.setWelcomeTour(false));

      return;
    }

    const newIndex = idIndex + 1;
    const newId = elementsIdsArray[newIndex];

    setIdIndex(newIndex);
    setHighLight(newId);
  };

  const skipButtonClickHandler = () => {
    setIsActive(false);

    dispatch(configActions.setWelcomeTour(false));
  };

  const modalConfirmHandler = () => {
    modalWindow.close();
    setIsActive(true);
  };

  const elementId = elementsIdsArray[idIndex];

  const { header, desc } = getWelcomeTourTextById(elementId);

  return (
    <>
      <WelcomeNotice
        target={modalWindow.target}
        onConfirm={modalConfirmHandler}
        onCancel={modalWindow.close}
      />

      {isActive && (
        <div className={styles.Wrapper}>
          <div className={styles.Card}>
            <P className={styles.CardHeader}>
              {header}
            </P>

            <P>
              {desc}
            </P>

            <Button type="success" className={styles.CardButton} onClick={nextButtonClickHandler}>
              {nextButtonLabel}
            </Button>

            <Button type="secondary" className={styles.SkipButton} onClick={skipButtonClickHandler}>
              Пропустить обучение
            </Button>
          </div>

          <div data-welcome-tour-id="action" className={styles.ActionWrapper}>
            <Action fullWidth onClick={actionClickHandler}>
              Выделенный текст
            </Action>
          </div>

          <Segments />
        </div>
      )}
    </>
  );
};
