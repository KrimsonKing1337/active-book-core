import { useDispatch, useSelector } from '@store';
import { configActions, configSelectors } from '@store/config';

import { useVibration } from '@hooks/effects/vibration';

import { Spoiler } from '@components/Spoiler';
import { Toggle } from '@components/Toggle';

import * as styles from './Vibration.module.scss';

export const Vibration = () => {
  const dispatch = useDispatch();

  const enabled = useSelector(configSelectors.vibration);

  const { vibrationOn } = useVibration();

  const toggleClickHandler = (value: boolean) => {
    dispatch(configActions.setVibration(value));

    if (value) {
      void vibrationOn(300);
    }
  };

  return (
    <div className={styles.Vibration}>
      <Toggle
        label="Вибрация (там, где доступно)"
        isActive={enabled}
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
