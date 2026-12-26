import { useEffect, useState } from 'react';

import classNames from 'classnames';

import { Label } from '@components/Label';

import * as styles from './Toggle.module.scss';

type Func = () => void;

export type ToggleProps = {
  [name: string]: any;
  label: string;
  isActiveDefault?: boolean;
  isActive?: boolean | undefined;
  withoutBorder?: boolean;
  onClickOn: Func;
  onClickOff: Func;
};

export const Toggle = ({
  label,
  isActiveDefault = true,
  isActive,
  withoutBorder = false,
  onClickOn,
  onClickOff,
  ...rest
}: ToggleProps) => {
  const [uncontrolledIsActive, setUncontrolledIsActive] = useState(isActiveDefault);

  useEffect(() => {
    setUncontrolledIsActive(isActiveDefault);
  }, [isActiveDefault]);

  const buttonClickHandler = (value: boolean, cb: Func) => {
    if (isActive === undefined) {
      if (value !== uncontrolledIsActive) {
        setUncontrolledIsActive(!uncontrolledIsActive);
      }
    }

    cb();
  };

  const toggleClassNames = classNames({
    [styles.Toggle]: true,
    [styles.isWithoutBorder]: withoutBorder,
  });

  let trueIsActive = isActive;

  if (isActive === undefined) {
    trueIsActive = uncontrolledIsActive;
  }

  const itemOnClassNames = classNames({
    [styles.Item]: true,
    [styles.isActive]: trueIsActive,
  });

  const itemOffClassNames = classNames({
    [styles.Item]: true,
    [styles.isActive]: !trueIsActive,
  });

  return (
    <div className={toggleClassNames} {...rest}>
      <Label label={label} />

      <div className={styles.ItemsWrapper} role="group" aria-label={label}>
        <button
          className={itemOnClassNames}
          type="button"
          aria-pressed={trueIsActive}
          onClick={() => buttonClickHandler(true, onClickOn)}
        >
          Вкл
        </button>

        <button
          className={itemOffClassNames}
          type="button"
          aria-pressed={!trueIsActive}
          onClick={() => buttonClickHandler(false, onClickOff)}
        >
          Выкл
        </button>
      </div>
    </div>
  );
};
