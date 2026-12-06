import type { IconTone } from '@/client/components/ui/iconTones';

export interface RecommendedTheme {
  name: string;
  family: string;
  url: string;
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
