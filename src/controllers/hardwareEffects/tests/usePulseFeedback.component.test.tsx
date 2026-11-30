import { act, renderHook } from '@testing-library/react';

import { usePulseFeedback } from '../hooks/usePulseFeedback';

test('replacement feedback survives a stale timer and a stale global stop signal', () => {
  jest.useFakeTimers();

  try {
    const first = new AbortController();
    const second = new AbortController();
    const setVisible = jest.fn();
    const { result } = renderHook(() => usePulseFeedback(setVisible));
    act(() => {
      void result.current.start({ duration: 50, signal: first.signal });
      jest.advanceTimersByTime(20);
      void result.current.start({ duration: 100, signal: second.signal });
      jest.advanceTimersByTime(30);
      first.abort();
    });
    expect(setVisible.mock.calls).toEqual([
      [true],
      [false],
      [true],
    ]);
    act(() => second.abort());
    expect(setVisible.mock.calls).toEqual([
      [true],
      [false],
      [true],
      [false],
    ]);
    expect(jest.getTimerCount()).toBe(0);
  } finally {
    jest.useRealTimers();
  }
});
