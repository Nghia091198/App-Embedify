import { useCallback, useState } from 'react';

interface ExpansionState {
  expandAll: boolean;
  overrides: ReadonlyMap<string, boolean>;
}

const INITIAL: ExpansionState = { expandAll: false, overrides: new Map() };

export function useHistoryExpansion() {
  const [state, setState] = useState<ExpansionState>(INITIAL);

  const isOpen = useCallback((key: string) => state.overrides.get(key) ?? state.expandAll, [state]);

  const toggle = useCallback((key: string) => {
    setState((prev) => {
      const overrides = new Map(prev.overrides);
      overrides.set(key, !(prev.overrides.get(key) ?? prev.expandAll));
      return { ...prev, overrides };
    });
  }, []);

  const setAll = useCallback((open: boolean) => setState({ expandAll: open, overrides: new Map() }), []);

  return { expandAll: state.expandAll, isOpen, toggle, setAll };
}
