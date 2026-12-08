import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { TOURS, type TourDefinition, type TourId } from '@/client/content/onboardingTour';
import { useCarriedNavigation } from '@/client/hooks/useCarriedNavigation';
import { TourContext, type TourState } from '@/client/stores/tourStore';

interface Running {
  tour: TourDefinition;
  stepIndex: number;
}

export function TourProvider({ children, tours = TOURS }: { children: ReactNode; tours?: readonly TourDefinition[] }) {
  const [running, setRunning] = useState<Running | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const { pathname } = useLocation();
  const { go } = useCarriedNavigation();

  const openPicker = useCallback(() => setPickerOpen(true), []);
  const closePicker = useCallback(() => setPickerOpen(false), []);
  const stop = useCallback(() => setRunning(null), []);

  const start = useCallback(
    (tourId: TourId) => {
      const tour = tours.find((candidate) => candidate.id === tourId);
      setPickerOpen(false);
      if (!tour) return;
      if (tour.startPath && tour.startPath !== pathname) go(tour.startPath);
      setRunning({ tour, stepIndex: 0 });
    },
    [tours, pathname, go],
  );

  const next = useCallback(
    () =>
      setRunning((current) =>
        current === null || current.stepIndex + 1 >= current.tour.steps.length ? null : { ...current, stepIndex: current.stepIndex + 1 },
      ),
    [],
  );

  const back = useCallback(
    () => setRunning((current) => (current === null ? null : { ...current, stepIndex: Math.max(0, current.stepIndex - 1) })),
    [],
  );

  const value = useMemo<TourState>(
    () => ({
      active: running !== null,
      tour: running?.tour ?? null,
      stepIndex: running?.stepIndex ?? 0,
      step: running ? (running.tour.steps[running.stepIndex] ?? null) : null,
      total: running?.tour.steps.length ?? 0,
      pickerOpen,
      openPicker,
      closePicker,
      start,
      stop,
      next,
      back,
    }),
    [running, pickerOpen, openPicker, closePicker, start, stop, next, back],
  );

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>;
}
