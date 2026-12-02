import type { ComponentProps } from 'preact';

export type StepperButtonProps = Omit<
   ComponentProps<'button'>,
   'aria-label' | 'class' | 'className'
> & {
   label: string;
};

export const StepperButton = ({ label, type = 'button', ...props }: StepperButtonProps) => (
   <button type={type} class="stepper__btn" aria-label={label} {...props} />
);
