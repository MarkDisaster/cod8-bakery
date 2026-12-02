import type { DayGroup, DayHours } from '@lembas/shared/api/types';
import type { FieldErrors } from '@lembas/shared/hooks/useFieldErrors';

import { Checkbox } from '@/components/ui/Checkbox';
import { FieldError } from '@/components/ui/FieldError';
import { Input } from '@/components/ui/Input';
import { cn } from '@/utils/cn';

const CLOSES_BEFORE_OPENS = 'Čas zavření musí být pozdější než čas otevření.';

export type DayHoursRowProps = {
   group: DayGroup;
   label: string;
   hours: DayHours;
   onChange: (patch: Partial<DayHours>) => void;
   fields: FieldErrors;
   /** The table's last row, which has no bottom border when the table is stacked. */
   isLast: boolean;
};

/** Field names match the API's errors. */
export const DayHoursRow = ({
   group,
   label,
   hours,
   onChange,
   fields,
   isLast,
}: DayHoursRowProps) => {
   const opensName = `${group}.opens`;
   const closesName = `${group}.closes`;
   // A closed group's times are disabled, so their earlier messages no longer apply.
   const errorOf = (name: string) => (hours.closed ? undefined : fields.errors[name]);
   const describe = (name: string) => (hours.closed ? {} : fields.describe(name));
   // "HH:MM" compares as a string; an empty time is left to `required`.
   const isClosesBeforeOpens =
      !hours.closed && hours.opens !== '' && hours.closes !== '' && hours.closes <= hours.opens;

   return (
      <tr class={cn('table__row', isLast && 'table__row--last')}>
         <th scope="row" class="table__cell table__cell--heading table__cell--name">
            {label}
         </th>
         <td class="table__cell table__cell--closed">
            <Checkbox
               label="Zavřeno"
               name={`${group}.closed`}
               aria-label={`${label} zavřeno`}
               checked={hours.closed}
               onChange={(event) => onChange({ closed: event.currentTarget.checked })}
            />
         </td>
         <td class="table__cell" data-label="Od">
            <Input
               variant="inline"
               measure="time"
               class="table__input"
               type="time"
               name={opensName}
               aria-label={`${label} od`}
               required={!hours.closed}
               disabled={hours.closed}
               data-error="Vyplňte čas otevření."
               {...describe(opensName)}
               value={hours.opens}
               onInput={(event) => onChange({ opens: event.currentTarget.value })}
            />
            <FieldError fieldKey={opensName} message={errorOf(opensName)} />
         </td>
         <td class="table__cell" data-label="Do">
            <Input
               // The order of the two times is a custom validity.
               ref={(element) =>
                  element?.setCustomValidity(isClosesBeforeOpens ? CLOSES_BEFORE_OPENS : '')
               }
               variant="inline"
               measure="time"
               class="table__input"
               type="time"
               name={closesName}
               aria-label={`${label} do`}
               required={!hours.closed}
               disabled={hours.closed}
               data-error={isClosesBeforeOpens ? CLOSES_BEFORE_OPENS : 'Vyplňte čas zavření.'}
               {...describe(closesName)}
               value={hours.closes}
               onInput={(event) => onChange({ closes: event.currentTarget.value })}
            />
            <FieldError fieldKey={closesName} message={errorOf(closesName)} />
         </td>
      </tr>
   );
};
