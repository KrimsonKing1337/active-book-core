import { useDispatch, useSelector } from '@store';

import { configActions, configSelectors } from '@store/config';
import { mainSelectors } from '@store/main';

import { useFlashlight } from '@hooks/effects/flashlight';

import { Spoiler } from '@components/Spoiler';
import { Toggle } from '@components/Toggle';


import * as styles from './Flashlight.module.scss';

export const Flashlight = () => {
  const dispatch = useDispatch();

  const { flashlightOn } = useFlashlight();
  const enabled = useSelector(configSelectors.flashlight);
  const flashlightProblems = useSelector(mainSelectors.flashlightProblems);

  const toggleClickHandler = (value: boolean) => {
    dispatch(configActions.setFlashlight(value));

    if (value) {
      void flashlightOn(100);
    }
  };

  return (
    <div className={styles.Flashlight}>
      <Toggle
        label="Вспышка (там, где доступно)"
        isActive={enabled}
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
