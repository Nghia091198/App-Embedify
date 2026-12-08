import { createContext, useContext } from 'react';
import type { TourDefinition, TourId, TourStep } from '@/client/content/onboardingTour';

export interface TourState {
  active: boolean;
  tour: TourDefinition | null;
  stepIndex: number;
  step: TourStep | null;
  total: number;
  pickerOpen: boolean;
  openPicker: () => void;
  closePicker: () => void;
  start: (tourId: TourId) => void;
  stop: () => void;
  next: () => void;
  back: () => void;
}

const IDLE: TourState = {
  active: false,
  tour: null,
  stepIndex: 0,
  step: null,
  total: 0,
  pickerOpen: false,
  openPicker: () => undefined,
  closePicker: () => undefined,
  start: () => undefined,
  stop: () => undefined,
  next: () => undefined,
  back: () => undefined,
};

export const TourContext = createContext<TourState>(IDLE);

export function useTour(): TourState {
  return useContext(TourContext);
}
