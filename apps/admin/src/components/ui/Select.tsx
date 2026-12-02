import type { ComponentProps } from 'preact';

import type { DistributiveOmit } from '@/@types/distributiveOmit';

export type SelectProps = DistributiveOmit<ComponentProps<'select'>, 'class' | 'className'>;

export const Select = (props: SelectProps) => <select class="input" {...props} />;
