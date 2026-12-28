import { useState } from 'react';

import { InteractiveText } from '../../src/components/InteractiveText';
import { Segment } from '../../src/components/Segment';

export const SegmentContent = () => {
  const [clicks, setClicks] = useState(0);

  const handlePhrase = () => setClicks((current) => current + 1);

  return (
    <>
      <Segment id="first" label="Сегмент A">
        <p>
          Текст первого сегмента
        </p>

        <InteractiveText onClick={handlePhrase}>
          Вложенная фраза
        </InteractiveText>

        <output data-testid="phrase-clicks">
          {clicks}
        </output>

        <video
          aria-label="Видео сегмента"
          src="/tests/unifiedVisualEffects/movie.webm"
          width={240}
          controls
          muted
          loop
        />
      </Segment>

      <Segment id="second" label="Сегмент B">
        <p>
          Текст второго сегмента
        </p>
      </Segment>
    </>
  );
};
