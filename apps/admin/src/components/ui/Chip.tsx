import type { ComponentProps } from 'preact';

import { cn } from '@/utils/cn';

export type ChipStyle = {
   isActive?: boolean;
   /** A square chip with an icon, and the short value beside it when there is one. */
   hasIcon?: boolean;
};

export const chipClass = ({ isActive = false, hasIcon = false }: ChipStyle, className?: string) =>
   cn('chip', hasIcon && 'chip--icon', isActive && 'chip--active', className);

export type ChipProps = Omit<ComponentProps<'button'>, 'aria-pressed' | 'class' | 'className'> &
   ChipStyle & {
      class?: string;
   };

/** A toggle: the pressed state is announced, not only shown. */
export const Chip = ({
   isActive = false,
   hasIcon,
   type = 'button',
   class: className,
   ...props
}: ChipProps) => (
   <button
      type={type}
      class={chipClass({ isActive, hasIcon }, className)}
      aria-pressed={isActive}
      {...props}
   />
);
