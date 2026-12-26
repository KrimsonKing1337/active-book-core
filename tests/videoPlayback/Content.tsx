import { useRef } from 'react';

import { Video } from '../../src/components/Video';
import { Carousel } from '../../src/components/Carousel';
import { InteractiveText } from '../../src/components/InteractiveText';
import { useReaderWindow } from '../../src/components/StoryWindowHost/hooks';
import { useGoToPage } from '../../src/hooks/control/useGoToPage';

import { FixtureDialog } from '../readerDialogs/FixtureDialog';

import { Gallery } from './Gallery';

export const Content = () => {
  const { goToPage } = useGoToPage();
  const otherRef = useRef<HTMLSpanElement>(null);
  const gallery = useReaderWindow({ kind: 'dialog', contentId: 'video-gallery' });
  const other = useReaderWindow({ kind: 'dialog', contentId: 'other-video' });
  const native = useReaderWindow({ kind: 'dialog', contentId: 'native-video' });
  const carousel = useReaderWindow({ kind: 'dialog', contentId: 'native-carousel' });

  const replace = () => {
    otherRef.current?.click();
  };

  return (
    <div>
      <Gallery prefix="page" />

      <Video
        id="outside"
        data-testid="outside"
        src="/tests/unifiedVisualEffects/movie.webm?id=outside"
        controls
        loop
        style={{ width: 200, height: 110 }}
      />

      <p>
        <InteractiveText aria-haspopup="dialog" onClick={gallery.open}>
          Video gallery
        </InteractiveText>

        {' · '}

        <InteractiveText ref={otherRef} aria-haspopup="dialog" onClick={other.open}>
          Other dialog
        </InteractiveText>

        {' · '}

        <InteractiveText aria-haspopup="dialog" onClick={native.open}>
          Native dialog
        </InteractiveText>

        {' · '}

        <InteractiveText aria-haspopup="dialog" onClick={carousel.open}>
          Native carousel
        </InteractiveText>
      </p>

      <FixtureDialog target={gallery.target} title="Video gallery">
        <Gallery prefix="dialog" />

        <button type="button" onClick={replace}>
          Replace dialog
        </button>
      </FixtureDialog>

      <FixtureDialog target={other.target} title="Other dialog">
        <Video
          id="other"
          data-testid="other"
          src="/tests/unifiedVisualEffects/movie.webm?id=other"
          controls
          loop
        />
      </FixtureDialog>

      <FixtureDialog target={native.target} title="Native dialog">
        <video
          data-testid="native-dialog"
          src="/tests/unifiedVisualEffects/movie.webm?id=native"
          controls
          muted
          loop
        />
      </FixtureDialog>

      <FixtureDialog target={carousel.target} title="Native carousel">
        <Carousel
          slides={[
            <video
              key="a"
              data-testid="native-a"
              controls
              muted
              src="/tests/unifiedVisualEffects/movie.webm"
            />,
            <video
              key="b"
              data-testid="native-b"
              controls
              muted
              autoPlay
              src="/tests/unifiedVisualEffects/movie.webm"
            />,
          ]}
        />
      </FixtureDialog>

      <button type="button" onClick={() => goToPage(2)}>
        Next page
      </button>
    </div>
  );
};
