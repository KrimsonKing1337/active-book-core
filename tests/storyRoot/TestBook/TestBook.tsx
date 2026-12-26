import { useRef, useState } from 'react';

import type { AppMode, Config } from '../../../src/@types';

import { StoreProvider } from '../../../src/store';
import { AppWrapper } from '../../../src/components/AppWrapper';
import { AppModeContext } from '../../../src/components/App/AppModeContext';
import { Page0 } from '../../../src/pages/Page0';

import { TestControls } from '../TestControls';
import { TestPage } from '../TestPage';

const config: Config = {
  id: 'book-visual-root-browser-test',
  pages: 2,
  defaultTheme: 'dark',
};

const audio = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
const query = new URLSearchParams(window.location.search);
let mode: AppMode = 'reader';

if (query.get('mode') === 'editor') {
  mode = 'editor';
}

export const TestBook = () => {
  const [pages, setPages] = useState(config.pages);
  const storyPages = Array.from({ length: pages }, (_, index) => {
    let content = null;

    if (index === 0) {
      content = <TestPage name="one" />;
    } else if (index === 1) {
      content = <TestPage name="two" />;
    }

    return { id: `page-${index + 1}`, content };
  });

  const currentConfig = { ...config, pages };
  const bookRef = useRef<HTMLDivElement>(null);

  const tools = (
    <>
      <TestControls />

      <button
        data-testid="grow-book"
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
        }}
        onClick={() => setPages(5)}
      >
        Add pages
      </button>
    </>
  );

  return (
    <AppModeContext value={mode}>
      <StoreProvider>
        <AppWrapper
          ref={bookRef}
          config={currentConfig}
          storyPages={storyPages}
          tableOfContents={[]}
          editorTools={tools}
        >

          <Page0 header="Audio unlock" audioSrcForInit={audio} showButton={false} />
        </AppWrapper>
      </StoreProvider>
    </AppModeContext>
  );
};
