import { useEffect, useState } from 'react';

import { useDispatch } from '@store';
import { configActions } from '@store/config';

import { Spoiler } from '@components/Spoiler';
import { Toggle } from '@components/Toggle';

import {
  createVibrationClient,
  startVibration,
  stopAllVibration,
} from '@utils/effects/vibration';

import * as styles from './Vibration.module.scss';

export const Vibration = () => {
  const dispatch = useDispatch();

  const [hardware] = useState(createVibrationClient);

  useEffect(() => {
    return hardware.stop;
  }, [hardware]);

  const toggleClickHandler = (value: boolean) => {
    dispatch(configActions.setVibration(value));

    if (!value) {
      void stopAllVibration();

      return;
    }

    const pulse = hardware.prepare();

    void startVibration(pulse, {
      duration: 300,
      canStart: () => !document.hidden,
    });
  };

  return (
    <div className={styles.Vibration}>
      <Toggle
        label="Вибрация (там, где доступно)"
        isActiveDefault={true}
        withoutBorder={true}
        onClickOn={() => toggleClickHandler(true)}
        onClickOff={() => toggleClickHandler(false)}
      />

      <Spoiler label="Не работает вибрация?">
        Проверьте, что ваше устройство поддерживает вибрацию, и что не включён беззвучный режим.
        Часто он не даёт вибрации срабатывать
      </Spoiler>
    </div>
  );
};
