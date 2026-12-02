import type { ComponentChildren } from 'preact';

export type BadgeVariant = 'neutral' | 'accent' | 'success' | 'danger';

export type BadgeProps = {
   variant: BadgeVariant;
   children: ComponentChildren;
};

export const Badge = ({ variant, children }: BadgeProps) => (
   <span class={`badge badge--${variant}`}>{children}</span>
);
