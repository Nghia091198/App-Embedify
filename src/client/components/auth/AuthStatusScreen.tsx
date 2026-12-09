import type { ReactNode } from 'react';
import { cn } from '@/client/lib/cn';

export interface AuthStatusAction {
  label: string;
  onClick: () => void;
  primary?: boolean;
}

interface AuthStatusScreenProps {
  title: string;
  detail?: ReactNode;
  tone?: 'neutral' | 'danger';
  actions?: readonly AuthStatusAction[];
}

export function AuthStatusScreen({ title, detail, tone = 'neutral', actions = [] }: AuthStatusScreenProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4">
      <div className="max-w-md text-center">
        <p className={cn('text-sm font-medium', tone === 'danger' ? 'text-danger' : 'text-on-surface')}>{title}</p>
        {detail ? <div className="mt-1 text-xs text-on-surface-variant">{detail}</div> : null}
      </div>
      {actions.length > 0 ? (
        <div className="flex flex-wrap items-center justify-center gap-2">
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              onClick={action.onClick}
              className={cn(
                'inline-flex min-h-11 items-center rounded-lg px-5 text-sm font-semibold hover:opacity-90',
                action.primary ? 'bg-primary text-on-primary' : 'border border-outline-variant text-on-surface',
              )}
            >
              {action.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
