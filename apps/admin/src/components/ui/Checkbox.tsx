import type { ComponentProps } from 'preact';

type CheckboxInputProps = Omit<ComponentProps<'input'>, 'type' | 'role' | 'class' | 'className'>;

export type CheckboxProps = CheckboxInputProps &
   ({ label: string } | { label?: undefined; 'aria-label': string });

/** The label around the box is its touch target: beside its text, or alone in a table cell. */
export const Checkbox = ({ label, ...props }: CheckboxProps) => (
   <label class={label === undefined ? 'tick' : 'toggle'} htmlFor={props.id}>
      <input type="checkbox" {...props} />
      {label}
   </label>
);
