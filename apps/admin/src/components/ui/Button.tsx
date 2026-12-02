import type { ComponentProps } from 'preact';

import { cn } from '@/utils/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'success' | 'danger' | 'soft-danger';

const VARIANT_CLASS: Record<ButtonVariant, string | undefined> = {
   primary: undefined,
   secondary: 'btn--secondary',
   success: 'btn--success',
   danger: 'btn--danger',
   'soft-danger': 'btn--soft-danger',
};

export type ButtonProps = Omit<ComponentProps<'button'>, 'class' | 'className'> & {
   class?: string;
   variant?: ButtonVariant;
};

export const Button = ({
   variant = 'primary',
   type = 'button',
   class: className,
   ...props
}: ButtonProps) => (
   <button type={type} class={cn('btn', VARIANT_CLASS[variant], className)} {...props} />
);
