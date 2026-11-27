import { useCallback, useEffect, useState } from 'react';

export interface Resource<T> {
  data: T | undefined;
  error: Error | undefined;
  loading: boolean;
  /** Asks the server again and keeps showing what is there until the new answer comes. */
  reload: () => void;
}

/**
 * Something read from the API, for as long as the screen shows it. `key` says what is being read:
 * when it changes, the old answer is dropped at once and a late answer to the old question is
 * ignored, so one product's page never shows another product.
 */
export function useResource<T>(key: string, load: (signal: AbortSignal) => Promise<T>, options: { keepPrevious?: boolean } = {}): Resource<T> {
  const [state, setState] = useState<{ key: string; data?: T; error?: Error }>({ key });
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(
      (data) => !controller.signal.aborted && setState({ key, data }),
      (error: Error) => !controller.signal.aborted && setState({ key, error }),
    );
    return () => controller.abort();
    // `load` is a new function on every render; `key` is what tells one question from another.
    // eslint-disable-next-line react-hooks/exhaustive-deps, @eslint-react/exhaustive-deps
  }, [key, turn]);

  // With keepPrevious, the last answer stays on screen while the next one is on its way (totals that
  // would otherwise blink on every change of the cart).
  const current: typeof state = state.key === key ? state : options.keepPrevious ? { key, data: state.data } : { key };
  return {
    data: current.data,
    error: current.error,
    loading: state.key !== key || (current.data === undefined && current.error === undefined),
    reload: useCallback(() => setTurn((value) => value + 1), []),
  };
}
