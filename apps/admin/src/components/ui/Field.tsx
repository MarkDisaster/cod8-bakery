import type { ComponentChildren } from 'preact';

import { FieldError } from '@/components/ui/FieldError';
import { cn } from '@/utils/cn';

export type FieldProps = {
   label: string;
   /** The control's id. */
   htmlFor: string;
   /** The key the form's errors use for the control, see useFieldErrors. */
   errorKey?: string;
   error?: string;
   class?: string;
   children: ComponentChildren;
};

/** A label above its control, with the control's error message below it. */
export const Field = ({
   label,
   htmlFor,
   errorKey,
   error,
   class: className,
   children,
}: FieldProps) => (
   <div class={cn('field', className)}>
      <label class="field__label" htmlFor={htmlFor}>
         {label}
      </label>
      {children}
      {errorKey && <FieldError fieldKey={errorKey} message={error} />}
   </div>
);
