import { useEffect, useRef } from 'react';

import { toast } from 'react-toastify';
import { stringifyCSSProperties } from 'react-style-stringify';
import { Howler } from 'howler';

import type { Config } from '@types';

import { useDispatch, useSelector } from '@store';

import { mainActions, mainSelectors } from '@store/main';
import { effectsActions, effectsSelectors } from '@store/effects/common';
import { configActions } from '@store/config';
import { initialState as configInitialState } from '@store/config/slice';
import { initialState as volumeInitialState } from '@store/volume/slice';
import { volumeActions } from '@store/volume';

import { setMuteToAllVideos } from '@components/AppWrapper/utils';

import { stopAllFlashlight } from '@utils/effects/flashlight';
import { stopAllVibration } from '@utils/effects/vibration';
import { seenPages } from '@utils/localStorage/seenPages';
import { getThemes } from '@utils/styles/getThemes';
import { set as localStorageSet, get as localStorageGet } from '@utils/localStorage/localStorage';

export const useVisibilityChangeHandler = () => {
  useEffect(() => {
    const stopHardware = () => {
      void stopAllVibration();
      void stopAllFlashlight();
    };

    const handler = () => {
      if (document.hidden) {
        Howler.mute(true);
        setMuteToAllVideos(true);

        stopHardware();
      } else {
        Howler.mute(false);
        setMuteToAllVideos(false);
      }
    };

    document.addEventListener('visibilitychange', handler);
    window.addEventListener('pagehide', stopHardware);

    return () => {
      document.removeEventListener('visibilitychange', handler);
      window.removeEventListener('pagehide', stopHardware);

      stopHardware();
    };
  }, []);
};

export const useDeleteAllVideosWithoutDataIdOnThePage = () => {
  const dispatch = useDispatch();

  const videosCurrentTimeRef = useRef<typeof videosCurrentTime>(null);

  const page = useSelector(mainSelectors.page);
  const videosCurrentTime = useSelector(effectsSelectors.videosCurrentTime);

  useEffect(() => {
    videosCurrentTimeRef.current = videosCurrentTime;
  }, [videosCurrentTime]);

  // Здесь ранее videosCurrentTime запрашивались напрямую из стора без зависимостей, мб нужно сделать через ref
  useEffect(() => {
    const videos = document.querySelectorAll('video');

    const savedTimes = videosCurrentTimeRef.current;
    const videosCurrentTimeNewValue: typeof videosCurrentTime = {};

    for (const videoCur of videos) {
      const id = videoCur.getAttribute('data-id') ?? '';
      const currentTime = savedTimes?.[id];

      if (id && currentTime !== undefined) {
        videosCurrentTimeNewValue[id] = currentTime;
      }
    }

    dispatch(effectsActions.setVideosCurrentTime(videosCurrentTimeNewValue));
  }, [page, dispatch]);
};

export const useAllPagesSeen = () => {
  const dispatch = useDispatch();

  const id = useSelector(mainSelectors.id);
  const page = useSelector(mainSelectors.page);
  const pages = useSelector(mainSelectors.pages);
  const authorComments = useSelector(mainSelectors.authorComments);
  const allPagesSeen = useSelector(mainSelectors.allPagesSeen);

  useEffect(() => {
    const allPagesSeen = localStorageGet(id, 'allPagesSeen');

    if (allPagesSeen) {
      dispatch(mainActions.setAllPagesSeen(true));
    }
  }, []);

  useEffect(() => {
    if (!id || !authorComments) {
      return;
    }

    seenPages.set(id, page);

    const seenPagesDecrypt = seenPages.get(id);
    const allPagesSeenLocalStorage = localStorageGet(id, 'allPagesSeen');

    if (allPagesSeenLocalStorage) {
      dispatch(mainActions.setAllPagesSeen(true));
      dispatch(configActions.setAuthorComments(true));

      return;
    }

    if (pages === 0) {
      return;
    }

    if (Object.keys(seenPagesDecrypt).length === pages && !allPagesSeen) {
      toast.success('Теперь доступны комментарии автора!');
      toast.success('Их можно найти по всему произведению');

      localStorageSet(id, { allPagesSeen: true });

      dispatch(mainActions.setAllPagesSeen(true));
      dispatch(configActions.setAuthorComments(true));
    }
  }, [
    page,
    pages,
    allPagesSeen,
  ]);
};

export const useBeforeUnloadHandler = () => {
  const id = useSelector(mainSelectors.id);
  const page = useSelector(mainSelectors.page);

  useEffect(() => {
    const listener = () => {
      if (page !== 0) {
        localStorageSet(id, { lastPage: page });
      }
    };

    window.addEventListener('beforeunload', listener);

    return () => {
      window.removeEventListener('beforeunload', listener);
    };
  }, [page]);
};

export const useSetUpConfig = (passedConfig: Config) => {
  const dispatch = useDispatch();

  useEffect(() => {
    const {
      id,
      defaultTheme,
      customThemes,
      disableThemes = false,
      bodyStyle,
      authorComments = 0,
    } = passedConfig;

    const config = localStorageGet(id, 'config');
    const volume = localStorageGet(id, 'volume');

    let themes = getThemes(customThemes);

    if (disableThemes) {
      themes = {
        [defaultTheme]: themes[defaultTheme],
      };
    }

    dispatch(configActions.setThemes(themes));
    dispatch(mainActions.setId(id));
    dispatch(mainActions.setAuthorComments(authorComments));

    const configForSet = config ?? configInitialState;
    const volumeForSet = volume ?? volumeInitialState;

    const configForSetting = {
      ...configForSet,
      themes,
      theme: defaultTheme,
    };

    dispatch(configActions.setAll(configForSetting));
    dispatch(volumeActions.setAll(volumeForSet));

    if (bodyStyle) {
      const bodyStyleForSet = stringifyCSSProperties(bodyStyle);

      document.querySelector('body')?.setAttribute('style', bodyStyleForSet);
    }
  }, []);
};
