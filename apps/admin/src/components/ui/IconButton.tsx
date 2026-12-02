import type { ComponentProps } from 'preact';

import { cn } from '@/utils/cn';

export type IconButtonVariant = 'secondary' | 'surface';

export type IconButtonProps = Omit<
   ComponentProps<'button'>,
   'aria-label' | 'class' | 'className'
> & {
   class?: string;
   /** The accessible name: an icon button shows no text. */
   label: string;
   variant?: IconButtonVariant;
};

export const IconButton = ({
   label,
   variant = 'secondary',
   type = 'button',
   class: className,
   ...props
}: IconButtonProps) => (
   <button
      type={type}
      class={cn('icon-btn', variant === 'surface' && 'icon-btn--surface', className)}
      aria-label={label}
      {...props}
   />
);
