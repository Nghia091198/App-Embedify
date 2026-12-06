const STORAGE_KEY = 'embedify.planBar.collapsed';
const COLLAPSED_VALUE = '1';

function readStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function isPlanBarCollapsed(): boolean {
  try {
    return readStorage()?.getItem(STORAGE_KEY) === COLLAPSED_VALUE;
  } catch {
    return false;
  }
}

export function collapsePlanBar(): void {
  try {
    readStorage()?.setItem(STORAGE_KEY, COLLAPSED_VALUE);
  } catch {
    return;
  }
}
