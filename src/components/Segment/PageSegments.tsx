import {
  type PropsWithChildren,
  createContext,
  useContext,
  useLayoutEffect,
  useState,
} from 'react';

import { useStore } from '@store';

import { useCanStartPageEffects, usePagePresented } from '@hooks/pagePresentation/context';

import { createSegmentSelection } from './selection';

const SegmentSelectionContext = createContext<ReturnType<typeof createSegmentSelection> | null>(null);

export const useSegmentSelection = () => {
  const selection = useContext(SegmentSelectionContext);

  if (!selection) {
    throw new Error('Segment must be rendered inside StoryContent');
  }

  return selection;
};

type PageSegmentsProps = PropsWithChildren & {
  initialSegmentId?: string | null;
};

export const PageSegments = ({ children, initialSegmentId = null }: PageSegmentsProps) => {
  const store = useStore();

  const presented = usePagePresented();
  const canStart = useCanStartPageEffects();

  const [selection] = useState(() => {
    return createSegmentSelection(initialSegmentId);
  });

  useLayoutEffect(() => {
    if (!presented || !canStart()) {
      return;
    }

    selection.present();

    // Abort on navigation even before React commits the next page.
    const unsubscribe = store.subscribe(() => {
      if (!canStart()) {
        selection.endVisit();
      }
    });

    return () => {
      unsubscribe();
      selection.endVisit();
    };
  }, [
    presented,
    selection,
    store,
    canStart,
  ]);

  return (
    <SegmentSelectionContext value={selection}>
      {children}
    </SegmentSelectionContext>
  );
};
