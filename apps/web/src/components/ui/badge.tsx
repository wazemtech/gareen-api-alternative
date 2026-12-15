import * as React from 'react';
import { cn } from '../../lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning';
}

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  const baseStyles =
    'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring';

  const variants = {
    default: 'border-transparent bg-primary/15 text-secondary-foreground border-primary/30',
    secondary: 'border-transparent bg-muted text-foreground border-border',
    destructive: 'border-transparent bg-primary/15 text-primary border-primary/30',
    outline: 'text-foreground border-border',
    success: 'border-transparent bg-primary/20 text-secondary-foreground border-primary/40',
    warning: 'border-transparent bg-primary/20 text-secondary-foreground border-primary/40',
  };

  return <div data-ui="badge" data-variant={variant} className={cn(baseStyles, variants[variant], className)} {...props} />;
}
