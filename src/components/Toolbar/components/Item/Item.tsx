import type { ComponentProps } from 'react';

import classNames from 'classnames';

import * as styles from './Item.module.scss';

export type ItemProps = ComponentProps<'button'>;

export const Item = ({
  children,
  className,
  ...props
}: ItemProps) => {
  const itemClassNames = classNames(styles.Item, className);

  return (
    <button {...props} className={itemClassNames} type="button">
      {children}
    </button>
  );
};
