import { FabTone, FloatingActionButton } from '@/client/components/ui/FloatingActionButton';
import { useTour } from '@/client/stores/tourStore';

export function TourLauncher() {
  const tour = useTour();
  return (
    <FloatingActionButton
      icon="school"
      label="Xem hướng dẫn thao tác"
      tone={FabTone.Surface}
      ariaLabel="Hướng dẫn sử dụng"
      ariaHaspopup="dialog"
      ariaPressed={tour.active}
      onClick={tour.openPicker}
    />
  );
}
