import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faTimes } from '@fortawesome/free-solid-svg-icons';

import { useReaderNavigation } from '@hooks/control/useReaderNavigation';

import * as styles from './Item.module.scss';

export type ItemProps = {
  pageNumber: number;
  onDelete: (bookmark: number) => void;
};

export const Item = ({ pageNumber, onDelete }: ItemProps) => {
  const { goToPage } = useReaderNavigation();

  const clickHandler = () => {
    goToPage(pageNumber);
  };

  return (
    <div className={styles.Item}>
      <button className={styles.PageNumber} type="button" onClick={clickHandler}>
        Страница {pageNumber}
      </button>

      <button
        className={styles.DeleteIcon}
        type="button"
        aria-label={`Удалить закладку страницы ${pageNumber}`}
        onClick={() => onDelete(pageNumber)}
      >
        <FontAwesomeIcon aria-hidden="true" icon={faTimes} />
      </button>
    </div>
  );
};
