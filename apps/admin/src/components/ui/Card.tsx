import type { ComponentProps } from 'preact';

import { cn } from '@/utils/cn';

export type CardVariant = 'default' | 'subtle' | 'inverse';

export type CardProps = Omit<ComponentProps<'section'>, 'class' | 'className' | 'ref'> & {
   as?: 'div' | 'section';
   variant?: CardVariant;
   class?: string;
};

export const Card = ({
   as: Element = 'div',
   variant = 'default',
   class: className,
   ...props
}: CardProps) => (
   <Element class={cn('card', variant !== 'default' && `card--${variant}`, className)} {...props} />
);
