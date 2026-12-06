export const ContentBlockStatus = {
  Configured: 'configured',
  Empty: 'empty',
} as const;

export type ContentBlockStatus = (typeof ContentBlockStatus)[keyof typeof ContentBlockStatus];

export function parseContentBlockStatus(value: unknown): ContentBlockStatus | null {
  switch (value) {
    case ContentBlockStatus.Configured:
    case ContentBlockStatus.Empty:
      return value;
    default:
      return null;
  }
}
