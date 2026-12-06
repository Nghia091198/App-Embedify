export interface TimeoutSignal {
  signal: AbortSignal;
  dispose: () => void;
}

export function withTimeout(parent: AbortSignal, ms: number): TimeoutSignal {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (parent.aborted) {
    abort();
  } else {
    parent.addEventListener('abort', abort, { once: true });
  }
  const timer = setTimeout(abort, ms);
  return {
    signal: controller.signal,
    dispose: () => {
      clearTimeout(timer);
      parent.removeEventListener('abort', abort);
    },
  };
}
