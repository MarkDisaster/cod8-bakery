import { pragueIsoDate } from '@lembas/shared/utils/format';
import type { ComponentChildren } from 'preact';

import { CalendarButton } from '@/components/ui/CalendarButton';
import { cn } from '@/utils/cn';

export type DateToolbarProps = {
   title: string;
   date: string;
   onChange: (date: string) => void;
   /**
    * A choice next to the days that is not a date — the default day in Plán pečení. While it is
    * active, no day is marked as chosen.
    */
   otherChoice?: { label: string; isActive: boolean; onSelect: () => void };
   /** A further control in the day picker's row, e.g. the pickup list's time filter. */
   pickerTool?: ComponentChildren;
   action?: ComponentChildren;
   /** Further rows that stay in the sticky header, e.g. the pickup search. */
   children?: ComponentChildren;
   className?: string;
};

const dayChip = (isActive: boolean) => cn('chip date-picker__chip', isActive && 'chip--active');

export const DateToolbar = ({
   title,
   date,
   onChange,
   otherChoice,
   pickerTool,
   action,
   children,
   className,
}: DateToolbarProps) => {
   const today = pragueIsoDate();
   const tomorrow = pragueIsoDate(new Date(), 1);
   const isDayChosen = !otherChoice?.isActive;
   const isOtherDay = date !== today && date !== tomorrow;

   return (
      <div class={cn('toolbar', className)}>
         <div class="toolbar__content">
            <h1 class="toolbar__title">{title}</h1>
            <div class="date-picker">
               <button
                  type="button"
                  class={dayChip(isDayChosen && date === today)}
                  onClick={() => onChange(today)}
               >
                  Dnes
               </button>
               <button
                  type="button"
                  class={dayChip(isDayChosen && date === tomorrow)}
                  onClick={() => onChange(tomorrow)}
               >
                  Zítra
               </button>
               <CalendarButton
                  value={date}
                  onChange={onChange}
                  active={isDayChosen && isOtherDay}
                  className="date-picker__chip"
               />
               {pickerTool}
               {otherChoice && (
                  <button
                     type="button"
                     class={dayChip(otherChoice.isActive)}
                     onClick={otherChoice.onSelect}
                  >
                     {otherChoice.label}
                  </button>
               )}
            </div>
            {action && <div class="toolbar__action">{action}</div>}
            {children}
         </div>
      </div>
   );
};
