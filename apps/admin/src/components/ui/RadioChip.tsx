import type { ComponentChildren, ComponentProps } from 'preact';

export type RadioChipProps = Omit<
   ComponentProps<'input'>,
   'type' | 'role' | 'class' | 'className'
> & {
   children: ComponentChildren;
};

/** A radio button drawn as a chip; the whole chip is its label. */
export const RadioChip = ({ children, ...props }: RadioChipProps) => (
   <label class="chip chip--choice">
      <input class="chip__input" type="radio" {...props} />
      {children}
   </label>
);
