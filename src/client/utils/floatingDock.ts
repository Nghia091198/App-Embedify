const STORAGE_KEY = 'embedify.floatingDock.hidden';
const HIDDEN_VALUE = '1';

function readStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function isFloatingDockHidden(): boolean {
  try {
    return readStorage()?.getItem(STORAGE_KEY) === HIDDEN_VALUE;
  } catch {
    return false;
  }
}

export function saveFloatingDockHidden(hidden: boolean): void {
  try {
    const storage = readStorage();
    if (hidden) storage?.setItem(STORAGE_KEY, HIDDEN_VALUE);
    else storage?.removeItem(STORAGE_KEY);
  } catch {
    return;
  }
}
