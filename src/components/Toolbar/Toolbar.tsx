import BookmarkIcon from '@assets/img/toolbar/i-bookmark.svg';
import FontSmallIcon from '@assets/img/toolbar/i-font-small.svg';
import FontBigIcon from '@assets/img/toolbar/i-font-big.svg';
import EtcIcon from '@assets/img/toolbar/i-etc.svg';

import { useDispatch, useSelector } from '@store';
import { configActions, configSelectors } from '@store/config';

import { useReaderWindow } from '@components/StoryWindowHost/hooks';
import { useStoryRegions } from '@components/StoryRegionsProvider';

import { VisualHost } from '@components/VisualHost';

import { getNewValueForNarrativeTextStyle } from '@utils/styles/getNewValueForNarrativeTextStyle';

import { Item } from './components/Item';
import { Nav } from './components/Nav';

import * as styles from './Toolbar.module.scss';
import * as itemStyles from './components/Item/Item.module.scss';

export type ToolbarProps = {
  sbMode?: boolean;
};

export const Toolbar = ({ sbMode }: ToolbarProps) => {
  const dispatch = useDispatch();

  const bookmarksWindow = useReaderWindow({ kind: 'bookmarks' });
  const menuWindow = useReaderWindow({ kind: 'menu' });

  const fontSize = useSelector(configSelectors.fontSize);

  const { refs } = useStoryRegions();

  const dispatchSetFontSize = (isMoreAction: boolean) => {
    const fontSizeNewValue = getNewValueForNarrativeTextStyle(fontSize, isMoreAction);

    if (fontSizeNewValue === fontSize) {
      return;
    }

    dispatch(configActions.setFontSize(fontSizeNewValue));
  };

  const bookmarkClickHandler = () => {
    bookmarksWindow.open();
  };

  const etcIconClickHandler = () => {
    menuWindow.open();
  };

  const fontSmallClickHandler = () => {
    dispatchSetFontSize(false);
  };

  const fontBigClickHandler = () => {
    dispatchSetFontSize(true);
  };

  return (
    <div ref={refs.toolbarFrame} className={styles.ToolbarFrame} data-story-region="toolbarFrame">
      <div
        ref={refs.toolbar}
        id="Toolbar"
        className={styles.Toolbar}
        data-story-region="toolbar"
        data-story-toolbar
      >
        {!sbMode && (
          <>
            <Item
              data-welcome-tour-id="bookmarks"
              aria-label="Закладки"
              aria-expanded={bookmarksWindow.isOpen}
              aria-controls="bookmarks"
              onClick={bookmarkClickHandler}
            >
              <BookmarkIcon aria-hidden="true" />
            </Item>

            <div className={itemStyles.Item} data-welcome-tour-id="navigation">
              <Nav />
            </div>
          </>
        )}

        <div data-welcome-tour-id="font" className={styles.FontSizeControlWrapper}>
          <Item aria-label="Уменьшить размер текста" onClick={fontSmallClickHandler}>
            <FontSmallIcon aria-hidden="true" />
          </Item>

          <Item aria-label="Увеличить размер текста" onClick={fontBigClickHandler}>
            <FontBigIcon aria-hidden="true" />
          </Item>
        </div>

        <Item
          className={styles.MenuItem}
          data-welcome-tour-id="config"
          aria-label="Настройки"
          aria-expanded={menuWindow.isOpen}
          aria-controls="reader-settings"
          onClick={etcIconClickHandler}
        >
          <EtcIcon aria-hidden="true" />
        </Item>

        <VisualHost region="toolbar" />
      </div>

      <VisualHost region="toolbarFrame" />
    </div>
  );
};
