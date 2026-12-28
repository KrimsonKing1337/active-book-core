export type SegmentActivity = {
  readonly id: string;
  /** Aborted before onExit, including when a page visit ends. */
  readonly signal: AbortSignal;
};

export type SegmentCallbacks = {
  onEnter?: (activity: SegmentActivity) => void | Promise<void>;
  onExit?: (activity: SegmentActivity) => void | Promise<void>;
};

type ReadCallbacks = () => SegmentCallbacks;
type ActiveSegment = {
  activity: SegmentActivity;
  controller: AbortController;
  readCallbacks: ReadCallbacks;
};

const notifyActivity = (active: ActiveSegment, event: keyof SegmentCallbacks) => {
  const { activity, readCallbacks } = active;

  const reportFailure = (error: unknown) => {
    const isAbort = error instanceof Error && error.name === 'AbortError';

    if (activity.signal.aborted && isAbort) {
      return;
    }

    console.error(`[active-book] Segment "${activity.id}" ${event} failed`, error);
  };

  try {
    const result = readCallbacks()[event]?.(activity);

    void result?.catch(reportFailure);
  } catch (error) {
    reportFailure(error);
  }
};

export const createSegmentSelection = (initialSegmentId: string | null) => {
  const segments = new Map<string, ReadCallbacks>();
  const listeners = new Set<() => void>();

  let pendingInitialId = initialSegmentId;
  let active: ActiveSegment | null = null;
  let isPresented = false;
  let isExiting = false;

  const notifySelectionChanged = () => {
    for (const listenerCur of listeners) {
      listenerCur();
    }
  };

  const exit = () => {
    const previous = active;

    if (!previous) {
      return false;
    }

    active = null;
    isExiting = true;

    try {
      previous.controller.abort();
      notifyActivity(previous, 'onExit');
    } finally {
      isExiting = false;
    }

    return true;
  };

  const select = (id: string) => {
    const readCallbacks = segments.get(id);

    if (!readCallbacks) {
      return;
    }

    if (!isPresented || isExiting) {
      return;
    }

    if (active?.activity.id === id) {
      return;
    }

    pendingInitialId = null;

    exit();

    // A cleanup callback can end the visit or remove the next segment synchronously.
    if (!isPresented || segments.get(id) !== readCallbacks) {
      notifySelectionChanged();

      return;
    }

    const controller = new AbortController();

    const activity = Object.freeze({ id, signal: controller.signal });

    active = {
      activity,
      controller,
      readCallbacks,
    };

    notifyActivity(active, 'onEnter');

    // Publish only the settled selection, not the temporary empty state during a switch.
    notifySelectionChanged();
  };

  const selectInitial = () => {
    if (pendingInitialId !== null) {
      select(pendingInitialId);
    }
  };

  const register = (id: string, readCallbacks: ReadCallbacks) => {
    const trimmedId = id.trim();

    if (!trimmedId || id !== trimmedId) {
      throw new Error('Segment requires a nonempty ID without surrounding whitespace');
    }

    if (segments.has(id)) {
      throw new Error(`Duplicate segment ID "${id}" on the page`);
    }

    segments.set(id, readCallbacks);

    if (isPresented && id === pendingInitialId) {
      queueMicrotask(selectInitial);
    }

    return () => {
      if (segments.get(id) !== readCallbacks) {
        return;
      }

      segments.delete(id);

      if (active?.activity.id === id) {
        exit();
        notifySelectionChanged();
      }
    };
  };

  const present = () => {
    isPresented = true;

    // Run after layout registrations and the StrictMode setup/cleanup probe.
    queueMicrotask(selectInitial);
  };

  const endVisit = () => {
    if (!isPresented) {
      return;
    }

    isPresented = false;

    if (exit()) {
      notifySelectionChanged();
    }
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  };

  const getActiveId = () => {
    return active?.activity.id ?? null;
  };

  return {
    register,
    present,
    endVisit,
    select,
    subscribe,
    getActiveId,
  };
};
