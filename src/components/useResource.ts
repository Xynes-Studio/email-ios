import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { errorMessage } from './ui';

type Resource<T> = { value?: T; error?: string; loading: boolean };

export function useResource<T>(load: (signal: AbortSignal) => Promise<T>, preserve = false) {
  const [resource, setResource] = useState<Resource<T>>({ loading: true });
  const refresh = useRef<(() => void) | null>(null);

  useFocusEffect(useCallback(() => {
    let controller: AbortController | undefined;
    function run() {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      setResource(previous => ({ value: preserve ? previous.value : undefined, loading: true }));
      void load(request.signal).then(value => {
        if (!request.signal.aborted) setResource({ value, loading: false });
      }).catch(error => {
        if (!request.signal.aborted) {
          setResource({ error: errorMessage(error, 'Could not load this screen.'), loading: false });
        }
      });
    }

    refresh.current = run;
    run();
    return () => {
      refresh.current = null;
      controller?.abort();
    };
  }, [load, preserve]));

  return { ...resource, reload: () => refresh.current?.() };
}
