import { useEffect, useState } from 'react';

import { useDispatch, useSelector } from '@store';

import { configActions } from '@store/config';
import { mainSelectors } from '@store/main';

import { Spoiler } from '@components/Spoiler';
import { Toggle } from '@components/Toggle';

import {
  createFlashlightClient,
  startFlashlight,
  stopAllFlashlight,
} from '@utils/effects/flashlight';

import * as styles from './Flashlight.module.scss';

export const Flashlight = () => {
  const dispatch = useDispatch();

  const [hardware] = useState(createFlashlightClient);
  const flashlightProblems = useSelector(mainSelectors.flashlightProblems);

  useEffect(() => hardware.stop, [hardware]);

  const toggleClickHandler = (value: boolean) => {
    dispatch(configActions.setFlashlight(value));

    if (!value) {
      void stopAllFlashlight();

      return;
    }

    const pulse = hardware.prepare();

    void startFlashlight(pulse, {
      duration: 100,
      canStart: () => !document.hidden,
    });
  };

  return (
    <div className={styles.Flashlight}>
      <Toggle
        label="Вспышка (там, где доступно)"
        isActiveDefault={true}
        onClickOn={() => toggleClickHandler(true)}
        onClickOff={() => toggleClickHandler(false)}
      />

      <Spoiler label="Не работает вспышка?">
        Проверьте, что дано разрешение для использования камеры.
        <br />
        (адресная строка браузера {'->'} замочек {'->'} разрешения)
        <br />
        Но иногда бывает, что даже если разрешения все есть, браузер не может достучаться до вспышки.
        Ниже будет выводится, чего он не смог найти:
        <br />
        <br />
        {flashlightProblems}
      </Spoiler>
    </div>
  );
};
