import { type ReactNode, StrictMode } from 'react';

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';

import { StoreProvider, store } from '@store';
import { mainActions } from '@store/main';

import { BookPresentationContext } from '@hooks/pagePresentation/context';
import { type SettlePageResource, usePageResource } from '@hooks/pagePresentation/usePageResource';

import { InteractiveText } from '@components/InteractiveText';
import { StoryContent } from '@components/StoryContent';

import { type SegmentActivity, Segment } from '..';

type ViewOptions = {
  initialSegmentId?: string;
  session?: string;
};

const view = (children: ReactNode, { initialSegmentId, session }: ViewOptions = {}) => (
  <StrictMode>
    <StoreProvider>
      <BookPresentationContext value={session ?? null}>
        <main id="narrative" tabIndex={-1}>
          <StoryContent initialSegmentId={initialSegmentId}>
            {children}
          </StoryContent>
        </main>
      </BookPresentationContext>
    </StoreProvider>
  </StrictMode>
);

// No separate selected state in the fixture. The button exposes the page's selection.
const button = (name: string) => screen.getByRole('button', { name });
const select = (name: string) => fireEvent.click(button(name));

const track = (events: string[]) => ({
  onEnter: ({ id, signal }: SegmentActivity) => {
    expect(signal.aborted).toBe(false);
    events.push(`enter:${id}`);
  },
  onExit: ({ id, signal }: SegmentActivity) => {
    expect(signal.aborted).toBe(true);
    events.push(`exit:${id}`);
  },
});

test('presents a page without segments', () => {
  render(view(
    <p>
      Ordinary page
    </p>,
  ));

  expect(screen.getByText('Ordinary page')).toBeVisible();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

test('keeps content visible with no initial choice and switches A → B → A without re-entering A', () => {
  const events: string[] = [];
  const handlers = track(events);

  render(view(
    <>
      <Segment id="a" label="A" {...handlers}>
        <p>
          A content
        </p>
      </Segment>

      <Segment id="b" label="B" {...handlers}>
        <p>
          B content
        </p>
      </Segment>
    </>,
  ));

  expect(button('A')).toHaveAttribute('aria-pressed', 'false');
  expect(button('B')).toHaveAttribute('aria-pressed', 'false');
  expect(events).toEqual([]);

  fireEvent.click(screen.getByText('A content'));
  expect(button('A')).toHaveFocus();
  expect(button('A')).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText('B content')).toBeVisible();
  select('B');
  expect(button('A')).toHaveAttribute('aria-pressed', 'false');
  expect(button('B')).toHaveAttribute('aria-pressed', 'true');
  select('A');
  select('A');

  expect(events).toEqual([
    'enter:a',
    'exit:a',
    'enter:b',
    'exit:b',
    'enter:a',
  ]);
});

test('uses the page’s initial ID in StrictMode and uses updated callbacks only on transition', async () => {
  const events: string[] = [];
  const first = track(events);
  const updatedEnter = jest.fn();
  const updatedExit = jest.fn();

  const options = { initialSegmentId: 'b' };
  const rendered = render(view(
    <>
      <Segment
        key="a"
        id="a"
        label="A"
        {...first}
      />

      <Segment
        key="b"
        id="b"
        label="B"
        {...first}
      />
    </>,
    options,
  ));

  await waitFor(() => expect(button('B')).toHaveAttribute('aria-pressed', 'true'));
  expect(events).toEqual(['enter:b']);

  rendered.rerender(view(
    <>
      <Segment
        key="b"
        id="b"
        label="B"
        onEnter={updatedEnter}
        onExit={updatedExit}
      />

      <Segment
        key="a"
        id="a"
        label="A"
        {...first}
      />
    </>,
    options,
  ));

  expect(updatedEnter).not.toHaveBeenCalled();
  expect(updatedExit).not.toHaveBeenCalled();
  expect(button('B')).toHaveAttribute('aria-pressed', 'true');
  rendered.unmount();
  expect(events).toEqual(['enter:b']);
  expect(updatedExit).toHaveBeenCalledTimes(1);
  expect(updatedExit.mock.calls[0][0].signal.aborted).toBe(true);
});

test('processes rapid clicks in order and leaves only the last segment active', () => {
  const events: string[] = [];
  const handlers = track(events);

  render(view(
    <>
      <Segment id="a" label="A" {...handlers} />
      <Segment id="b" label="B" {...handlers} />
      <Segment id="c" label="C" {...handlers} />
    </>,
  ));

  act(() => {
    select('A');
    select('B');
    select('C');
    select('C');
  });

  expect(events).toEqual([
    'enter:a',
    'exit:a',
    'enter:b',
    'exit:b',
    'enter:c',
  ]);
  expect(button('C')).toHaveAttribute('aria-pressed', 'true');
});

test('exits on removal, returns focus to the narrative and clears selection', async () => {
  const events: string[] = [];
  const handlers = track(events);
  const options = { initialSegmentId: 'b' };

  const a = <Segment
    key="a"
    id="a"
    label="A"
    {...handlers}
  />;
  const b = <Segment
    key="b"
    id="b"
    label="B"
    {...handlers}
  />;

  const both = (
    <>
      {a}
      {b}
    </>
  );

  const rendered = render(view(both, options));

  await waitFor(() => expect(button('B')).toHaveAttribute('aria-pressed', 'true'));
  button('B').focus();

  rendered.rerender(view(
    <>
      {a}
    </>,
    options,
  ));

  await waitFor(() => expect(screen.getByRole('main')).toHaveFocus());
  expect(button('A')).toHaveAttribute('aria-pressed', 'false');
  expect(events).toEqual(['enter:b', 'exit:b']);

  rendered.rerender(view(both, options));
  await act(async () => {});
  expect(button('B')).toHaveAttribute('aria-pressed', 'false');
  expect(events).toEqual(['enter:b', 'exit:b']);
});

test('respects page readiness, aborts on navigation and reapplies initial selection on return', async () => {
  const events: string[] = [];
  const handlers = track(events);
  let settleResource: SettlePageResource | undefined;
  let activity: SegmentActivity | undefined;

  const subscribe = (settle: SettlePageResource) => {
    settleResource = settle;
  };

  const Resource = () => {
    usePageResource(subscribe);

    return null;
  };

  const sessionId = 'segments';
  const options = { session: sessionId, initialSegmentId: 'a' };

  const handleEnter = (next: SegmentActivity) => {
    activity = next;
    handlers.onEnter(next);
  };

  const segment = <Segment
    id="a"
    label="A"
    onEnter={handleEnter}
    onExit={handlers.onExit}
  />;

  const page = view(
    <>
      <Resource />
      {segment}
    </>,
    options,
  );

  store.dispatch(mainActions.openBookSession({
    sessionId,
    pageIds: ['first', 'second'],
    initialPage: 'first',
  }));

  const rendered = render(page);

  try {
    expect(rendered.container.querySelector('[data-story-content]')).toHaveAttribute('inert');
    expect(events).toEqual([]);

    act(() => settleResource?.('ready'));
    await waitFor(() => expect(button('A')).toHaveAttribute('aria-pressed', 'true'));
    const firstActivity = activity;

    const anotherPage = view(
      <p>
        Another page
      </p>,
      { session: sessionId },
    );

    act(() => {
      store.dispatch(mainActions.setPage('second'));
      expect(firstActivity?.signal.aborted).toBe(true);
      rendered.rerender(anotherPage);
    });

    expect(events).toEqual(['enter:a', 'exit:a']);

    act(() => {
      store.dispatch(mainActions.setPage('first'));
      rendered.rerender(page);
    });

    expect(events).toEqual(['enter:a', 'exit:a']);
    act(() => settleResource?.('ready'));
    await waitFor(() => expect(button('A')).toHaveAttribute('aria-pressed', 'true'));
    expect(activity).not.toBe(firstActivity);
    expect(events).toEqual([
      'enter:a',
      'exit:a',
      'enter:a',
    ]);
  } finally {
    rendered.unmount();
    store.dispatch(mainActions.closeBookSession(sessionId));
  }
});

test('a late initial segment never takes over after the reader selects another one', async () => {
  const initial = { initialSegmentId: 'b' };
  const a = <Segment key="a" id="a" label="A" />;
  const rendered = render(view(
    <>
      {a}
    </>,
    initial,
  ));
  select('A');

  rendered.rerender(view(
    <>
      {a}
      <Segment key="b" id="b" label="B" />
    </>,
    initial,
  ));
  await act(async () => {});

  expect(button('A')).toHaveAttribute('aria-pressed', 'true');
  expect(button('B')).toHaveAttribute('aria-pressed', 'false');
});

test('an aborted asynchronous activation cannot start playback after selection changes', async () => {
  let finishLoad!: () => void;

  const gate = new Promise<void>((resolve) => {
    finishLoad = resolve;
  });
  const play = jest.fn();
  const begin = async ({ signal }: SegmentActivity) => {
    await gate;

    if (!signal.aborted) {
      play();
    }
  };

  render(view(
    <>
      <Segment id="a" label="A" onEnter={begin} />
      <Segment id="b" label="B" />
    </>,
  ));

  select('A');
  select('B');
  await act(async () => finishLoad());
  expect(play).not.toHaveBeenCalled();
  select('A');
  await waitFor(() => expect(play).toHaveBeenCalledTimes(1));
});

test('nested links, buttons and media handle clicks without selecting their segment', () => {
  const nested = jest.fn();
  const link = jest.fn();

  render(view(
    <Segment id="a" label="A">
      <a href="#destination" onClick={link}>
        Link
      </a>

      <button type="button" onClick={nested}>
        Nested button
      </button>

      <video aria-label="Player" controls />
    </Segment>,
  ));

  fireEvent.click(screen.getByRole('link', { name: 'Link' }));
  select('Nested button');
  fireEvent.click(screen.getByLabelText('Player'));

  expect(link).toHaveBeenCalledTimes(1);
  expect(nested).toHaveBeenCalledTimes(1);
  expect(button('A')).toHaveAttribute('aria-pressed', 'false');
});

test('the first click on an inactive text trigger selects only the segment', () => {
  const nested = jest.fn();

  render(view(
    <Segment id="a" label="A">
      <InteractiveText onClick={nested}>
        <strong>
          Trigger
        </strong>
      </InteractiveText>
    </Segment>,
  ));

  const triggerText = screen.getByText('Trigger');

  fireEvent.click(triggerText);
  expect(button('A')).toHaveAttribute('aria-pressed', 'true');
  expect(button('Trigger')).toHaveFocus();
  expect(nested).not.toHaveBeenCalled();

  fireEvent.click(triggerText);
  expect(nested).toHaveBeenCalledTimes(1);
});
