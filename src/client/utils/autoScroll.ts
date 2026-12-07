export const ScrollDirection = {
  Down: 1,
  Up: -1,
} as const;
export type ScrollDirection = (typeof ScrollDirection)[keyof typeof ScrollDirection];

export interface AutoScrollState {
  position: number;
  direction: ScrollDirection;
  holdUntil: number;
}

export interface AutoScrollStep {
  now: number;
  elapsedMs: number;
  maxScroll: number;
  pxPerSecond: number;
  edgePauseMs: number;
}

const MS_PER_SECOND = 1000;

export function advanceAutoScroll(state: AutoScrollState, step: AutoScrollStep): AutoScrollState {
  if (step.maxScroll <= 0 || step.now < state.holdUntil) return state;
  const position = state.position + (state.direction * step.pxPerSecond * step.elapsedMs) / MS_PER_SECOND;
  if (position >= step.maxScroll) {
    return { position: step.maxScroll, direction: ScrollDirection.Up, holdUntil: step.now + step.edgePauseMs };
  }
  if (position <= 0) {
    return { position: 0, direction: ScrollDirection.Down, holdUntil: step.now + step.edgePauseMs };
  }
  return { ...state, position };
}
