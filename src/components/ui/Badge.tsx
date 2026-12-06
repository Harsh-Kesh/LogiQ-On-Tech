import React from 'react';

export type BadgeVariant = 'purple' | 'indigo' | 'teal' | 'amber' | 'sky' | 'rose' | 'slate' | 'success' | 'danger' | 'warning' | 'neutral';

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  size?: 'sm' | 'md';
  className?: string;
}

// Status colours: tinted background + dark text (all ≥ 4.5:1) + a matching ring.
export function Badge({ children, variant = 'indigo', size = 'sm', className = '' }: BadgeProps) {
  const variantStyles: Record<BadgeVariant, string> = {
    purple: 'bg-brand-50 text-brand-700 ring-brand-200',
    indigo: 'bg-brand-50 text-brand-700 ring-brand-200',
    teal: 'bg-signal-50 text-signal-800 ring-signal-200',
    success: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
    amber: 'bg-amber-50 text-amber-800 ring-amber-200',
    warning: 'bg-amber-50 text-amber-800 ring-amber-200',
    sky: 'bg-sky-50 text-sky-800 ring-sky-200',
    rose: 'bg-rose-50 text-rose-800 ring-rose-200',
    danger: 'bg-rose-50 text-rose-800 ring-rose-200',
    slate: 'bg-slate-100 text-slate-700 ring-slate-200',
    neutral: 'bg-slate-50 text-slate-600 ring-slate-200',
  };

  const sizeStyles = {
    sm: 'px-2 py-0.5 text-xs font-semibold',
    md: 'px-2.5 py-1 text-xs font-semibold',
  };

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full ring-1 ring-inset whitespace-nowrap ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}>
      {children}
    </span>
  );
}
