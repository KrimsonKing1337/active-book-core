import classNames from 'classnames';


import { useDispatch, useSelector } from '@store';
import { configActions, configSelectors } from '@store/config';

import { Label } from '@components/Label';

import { getNewValueForNarrativeTextStyle } from '@utils/styles/getNewValueForNarrativeTextStyle';

import * as styles from './LineHeight.module.scss';

const getClassNames = (className: string) => {
  return classNames([
    styles.Item,
    className,
  ]);
};

export const LineHeight = () => {
  const dispatch = useDispatch();
  const lineHeight = useSelector(configSelectors.lineHeight);

  const dispatchSetLineHeight = (isMoreAction: boolean) => {
    const lineHeightNewValue = getNewValueForNarrativeTextStyle(lineHeight, isMoreAction);

    if (lineHeightNewValue === lineHeight) {
      return;
    }

    dispatch(configActions.setLineHeight(lineHeightNewValue));
  };

  const minusClickHandler = () => {
    dispatchSetLineHeight(false);
  };

  const plusClickHandler = () => {
    dispatchSetLineHeight(true);
  };

  const currentValueLabel = `${lineHeight}%`;

  const minusItemClassNames = getClassNames(styles.isMinus);
  const valueItemClassNames = getClassNames(styles.isValue);
  const plusItemClassNames = getClassNames(styles.isPlus);

  return (
    <div className={styles.LineHeight}>
      <Label label="Межстрочный интервал" />

      <div className={styles.ItemsWrapper}>
        <button
          className={minusItemClassNames}
          type="button"
          aria-label="Уменьшить межстрочный интервал"
          onClick={minusClickHandler}
        >
          -
        </button>

        <div className={valueItemClassNames}>
          {currentValueLabel}
        </div>

        <button
          className={plusItemClassNames}
          type="button"
          aria-label="Увеличить межстрочный интервал"
          onClick={plusClickHandler}
        >
          +
        </button>
      </div>
    </div>
  );
};
