import { AsyncLocalStorage } from 'node:async_hooks';

export const CallPriority = {
  Interactive: 'interactive',
  Background: 'background',
} as const;

export type CallPriority = (typeof CallPriority)[keyof typeof CallPriority];

const storage = new AsyncLocalStorage<CallPriority>();

export function runAsBackground<T>(work: () => T): T {
  return storage.run(CallPriority.Background, work);
}

export function currentCallPriority(): CallPriority {
  return storage.getStore() ?? CallPriority.Interactive;
}
