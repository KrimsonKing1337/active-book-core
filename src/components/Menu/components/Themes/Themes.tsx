import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCheck } from '@fortawesome/free-solid-svg-icons';

import { useDispatch, useSelector } from '@store';
import { configActions, configSelectors } from '@store/config';

import { Label } from '@components/Label';
import { Spoiler } from '@components/Spoiler';

import { getIsMobile } from '@utils/mobile/getIsMobile';

import * as styles from './Themes.module.scss';

const isMobile = getIsMobile();

const themeLabels: Record<string, string> = {
  dark: 'Тёмная',
  orange: 'Оранжевая',
  darkBlue: 'Тёмно-синяя',
  light: 'Светлая',
  black: 'Чёрная',
  book: 'Тема произведения',
};

export const Themes = () => {
  const dispatch = useDispatch();

  const activeTheme = useSelector(configSelectors.theme);
  const themes = useSelector(configSelectors.themes);

  const clickHandler = (theme: string) => {
    dispatch(configActions.setTheme(theme));
  };

  return (
    <div className={styles.Themes}>
      <Label label="Оформление" />

      <div className={styles.ThemesItemsWrapper} role="group" aria-label="Темы оформления">
        {Object.entries(themes).map(([themeName, themeOptions]) => {
          const { main, bg } = themeOptions;

          const style = {
            backgroundColor: bg,
            color: main,
            borderColor: main,
          };

          const selected = activeTheme === themeName;
          const ariaLabel = themeLabels[themeName] ?? themeName;

          return (
            <button
              key={themeName}
              type="button"
              style={style}
              className={styles.ThemesItem}
              aria-label={ariaLabel}
              aria-pressed={selected}
              onClick={() => clickHandler(themeName)}
            >
              {selected && (
                <FontAwesomeIcon aria-hidden="true" icon={faCheck} />
              )}
            </button>
          );
        })}
      </div>

      {isMobile && (
        <Spoiler label="Внимание" className={styles.Spoiler}>
          Если цвета меняются некорректно - проверьте настройки тёмного режима вашего телефона.
          Например, у Xiaomi это Настройки {'->'} Экран {'->'} Параметры тёмного режима.
          Там найти activeBook и убедиться, что туда-сюдашечка не находится в положении "вкл"
        </Spoiler>
      )}
    </div>
  );
};
