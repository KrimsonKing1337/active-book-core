import { useSelector } from '@store';
import { mainSelectors } from '@store/main';

import { useReaderNavigation } from '@hooks/control/useReaderNavigation';

import * as styles from './Item.module.scss';

export type ItemProps = {
  title: string;
  subtitle?: string;
  pageNumber: number;
};

export const Item = ({
  title,
  subtitle = '',
  pageNumber,
}: ItemProps) => {
  const { goToPage } = useReaderNavigation();

  const pages = useSelector(mainSelectors.pages);
  const currentPage = useSelector(mainSelectors.page);

  const targetPage = Math.min(pageNumber, pages);
  let current: 'page' | undefined;

  if (targetPage === currentPage) {
    current = 'page';
  }

  const clickHandler = () => {
    goToPage(targetPage);
  };

  return (
    <button
      className={styles.Item}
      type="button"
      aria-current={current}
      onClick={clickHandler}
    >
      <span className={styles.Title}>
        {title}
      </span>

      <span className={styles.Subtitle}>
        {subtitle}
      </span>

      <span className={styles.PageNumber}>
        {pageNumber}
      </span>
    </button>
  );
};
