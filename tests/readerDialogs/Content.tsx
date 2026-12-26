import { useRef, useState } from 'react';

import { InteractiveText } from '../../src/components/InteractiveText';
import { useReaderWindow } from '../../src/components/StoryWindowHost/hooks';
import { Video } from '../../src/components/Video';
import { useGoToPage } from '../../src/hooks/control/useGoToPage';

import { ConfirmCases } from './ConfirmCases';
import { FixtureDialog } from './FixtureDialog';

const image = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="400"><rect width="900" height="400" fill="teal"/></svg>',
);

export const Content = () => {
  const [isOwnerVisible, setOwnerVisible] = useState(true);
  const [backgroundClicks, setBackgroundClicks] = useState(0);
  const [phraseClicks, setPhraseClicks] = useState(0);
  const secondRef = useRef<HTMLSpanElement>(null);
  const firstRef = useRef<HTMLSpanElement>(null);
  const { goToPage } = useGoToPage();
  const first = useReaderWindow({ kind: 'dialog', contentId: 'video-a' });
  const second = useReaderWindow({ kind: 'dialog', contentId: 'video-b' });
  const note = useReaderWindow({ kind: 'dialog', contentId: 'note' });
  const imageWindow = useReaderWindow({ kind: 'dialog', contentId: 'secret-image' });

  const replace = () => {
    secondRef.current?.click();
  };

  const hideTrigger = () => {
    const trigger = firstRef.current;

    if (trigger) {
      trigger.style.display = 'none';
    }
  };

  return (
    <div data-testid="reader-content">
      <button type="button" onClick={() => setBackgroundClicks((count) => count + 1)}>
        Фоновая кнопка
      </button>

      <output data-testid="background-clicks">
        {backgroundClicks}
      </output>

      <p data-testid="interactive-paragraph" style={{ maxWidth: '14em' }}>
        <span data-testid="phrase-prefix">До: </span>

        <InteractiveText onClick={() => setPhraseClicks((count) => count + 1)}>
          <strong>Длинная фраза</strong>{' с '}<em>несколькими стилями</em>{' текста и завершающим словом'}
        </InteractiveText>

        {'. '}

        <a href="#phrase-activations">
          Обычная ссылка
        </a>
      </p>

      <output id="phrase-activations" data-testid="phrase-activations">
        {phraseClicks}
      </output>

      {isOwnerVisible && (
        <>
          <p>
            {'Смотреть '}

            <InteractiveText ref={firstRef} aria-haspopup="dialog" onClick={first.open}>
              Видео A
            </InteractiveText>

            .
          </p>

          <FixtureDialog target={first.target} title="Видео A" mode="media">
            <Video
              id="dialog-video-a"
              src="/tests/unifiedVisualEffects/movie.webm"
              controls
              loop
            />

            <button type="button" onClick={hideTrigger}>
              Скрыть исходный триггер
            </button>

            <button type="button" onClick={replace}>
              Заменить на видео B
            </button>

            <button type="button" onClick={() => setOwnerVisible(false)}>
              Удалить владельца окна
            </button>

            <button type="button" onClick={() => goToPage(2)}>
              Перейти со страницы окна
            </button>
          </FixtureDialog>
        </>
      )}

      <p>
        <InteractiveText ref={secondRef} aria-haspopup="dialog" onClick={second.open}>
          Видео B
        </InteractiveText>
      </p>

      <FixtureDialog target={second.target} title="Видео B" mode="media">
        <Video
          id="dialog-video-b"
          src="/tests/unifiedVisualEffects/movie.webm"
          controls
          loop
        />
      </FixtureDialog>

      <p>
        <InteractiveText style={{ color: '#fd0', fontWeight: 'bold' }} aria-haspopup="dialog" onClick={note.open}>
          Комментарий автора
        </InteractiveText>

        {' · '}

        <InteractiveText aria-haspopup="dialog" onClick={imageWindow.open}>
          Секрет
        </InteractiveText>
      </p>

      <FixtureDialog target={note.target} title="Комментарий автора">
        <p>
          Дополнительное пояснение автора
        </p>
      </FixtureDialog>

      <FixtureDialog target={imageWindow.target} title="Секрет" mode="media">
        <img alt="Секретная иллюстрация" src={image} />
      </FixtureDialog>

      <ConfirmCases />
    </div>
  );
};
