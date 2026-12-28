import { type SegmentActivity, createSegmentSelection } from '../selection';

test('publishes the new selection without notifying subscribers in the middle of a switch', () => {
  const selection = createSegmentSelection(null);
  const started: SegmentActivity[] = [];
  const onEnter = (activity: SegmentActivity) => {
    started.push(activity);
  };

  selection.register('a', () => ({ onEnter }));
  selection.register('b', () => ({ onEnter }));
  selection.register('c', () => ({ onEnter }));
  selection.present();
  selection.select('a');

  const snapshots: (string | null)[] = [];

  selection.subscribe(() => {
    const activeId = selection.getActiveId();

    snapshots.push(activeId);

    if (activeId === null) {
      selection.select('c');
    }
  });

  selection.select('b');

  const switchSnapshots = [...snapshots];
  const liveActivities = started.filter(({ signal }) => !signal.aborted);
  const liveIds = liveActivities.map(({ id }) => id);

  selection.endVisit();

  expect(switchSnapshots).toEqual(['b']);
  expect(started.map(({ id }) => id)).toEqual(['a', 'b']);
  expect(liveIds).toEqual(['b']);
  expect(started.every(({ signal }) => signal.aborted)).toBe(true);
});

test('does not enter an unregistered replacement when cleanup removes it', () => {
  const selection = createSegmentSelection(null);
  const onEnter = jest.fn();
  const unregister = selection.register('b', () => ({ onEnter }));
  const onExit = () => unregister();

  selection.register('a', () => ({ onExit }));

  selection.present();
  selection.select('a');

  const snapshots: (string | null)[] = [];

  selection.subscribe(() => {
    snapshots.push(selection.getActiveId());
  });

  selection.select('b');

  expect(onEnter).not.toHaveBeenCalled();
  expect(selection.getActiveId()).toBeNull();
  expect(snapshots).toEqual([null]);
});

test('does not activate the next segment if cleanup ends the visit', () => {
  const selection = createSegmentSelection(null);
  const onEnter = jest.fn();
  const onExit = () => selection.endVisit();

  selection.register('a', () => ({ onExit }));
  selection.register('b', () => ({ onEnter }));

  selection.present();
  selection.select('a');
  selection.select('b');

  expect(onEnter).not.toHaveBeenCalled();
  expect(selection.getActiveId()).toBeNull();
});

test('activates a late initial segment only while the visit is presented', async () => {
  const selection = createSegmentSelection('late');
  const onEnter = jest.fn();

  selection.present();
  await Promise.resolve();

  expect(selection.getActiveId()).toBeNull();

  selection.register('late', () => ({ onEnter }));
  await Promise.resolve();

  expect(selection.getActiveId()).toBe('late');
  expect(onEnter).toHaveBeenCalledTimes(1);

  selection.endVisit();
  expect(onEnter.mock.calls[0][0].signal.aborted).toBe(true);

  const cancelled = createSegmentSelection('late');

  cancelled.present();
  cancelled.register('late', () => ({ onEnter }));
  cancelled.endVisit();
  await Promise.resolve();

  expect(cancelled.getActiveId()).toBeNull();
  expect(onEnter).toHaveBeenCalledTimes(1);
});

test('rejects invalid IDs and duplicate registrations but allows reuse after removal', () => {
  const selection = createSegmentSelection(null);
  const readCallbacks = () => ({});

  expect(() => selection.register('', readCallbacks)).toThrow('nonempty ID');
  expect(() => selection.register(' a ', readCallbacks)).toThrow('nonempty ID');

  const unregister = selection.register('a', readCallbacks);

  expect(() => selection.register('a', readCallbacks)).toThrow('Duplicate segment ID');

  unregister();
  expect(() => selection.register('a', readCallbacks)).not.toThrow();
});
