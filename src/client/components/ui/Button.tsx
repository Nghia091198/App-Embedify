import type { ComponentProps } from 'react';
import { cn } from '@/client/lib/cn';

export const ButtonVariant = {
  Filled: 'filled',
  Tonal: 'tonal',
  Outlined: 'outlined',
  Text: 'text',
} as const;

export type ButtonVariant = (typeof ButtonVariant)[keyof typeof ButtonVariant];

interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant;
}

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  [ButtonVariant.Filled]: 'bg-primary text-on-primary hover:opacity-90',
  [ButtonVariant.Tonal]: 'bg-tone-blue-bg text-tone-blue-fg hover:opacity-90',
  [ButtonVariant.Outlined]: 'border border-primary text-primary hover:bg-tone-blue-bg',
  [ButtonVariant.Text]: 'text-primary hover:bg-tone-blue-bg',
};

export function Button({ variant = ButtonVariant.Filled, className, type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-[20px] px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40',
        VARIANT_CLASS[variant],
        className,
      )}
      {...rest}
    />
  );
}
