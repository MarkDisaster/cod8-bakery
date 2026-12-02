import type { ComponentProps } from 'preact';

import type { DistributiveOmit } from '@/@types/distributiveOmit';
import { cn } from '@/utils/cn';

export type InputVariant = 'field' | 'inline';

export type InputMeasure = 'qty' | 'time' | 'price';

export type InputProps = DistributiveOmit<ComponentProps<'input'>, 'class' | 'className'> & {
   class?: string;
   /** Field: under its own label. Inline: in a table cell or a heading, named by aria-label. */
   variant?: InputVariant;
   /** A narrow input sized for its content. */
   measure?: InputMeasure;
};

export const Input = ({ variant = 'field', measure, class: className, ...props }: InputProps) => (
   <input
      class={cn(
         variant === 'field' ? 'field__input' : 'input',
         measure && `input--${measure}`,
         className,
      )}
      {...props}
   />
);
