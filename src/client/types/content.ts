import type { IconTone } from '@/client/components/ui/iconTones';

export interface ThemePreviewImages {
  desktop: string | null;
  mobile: string | null;
}

export interface RecommendedTheme {
  name: string;
  family: string;
  url: string;
  preview: ThemePreviewImages;
  priceVnd: number | null;
  description: string;
  points: readonly string[];
}

export interface AboutFeature {
  icon: string;
  tone: IconTone;
  title: string;
  description: string;
  highlight?: boolean;
}
