import { pragueIsoDate } from '@lembas/shared/utils/format';
import type { ComponentChildren } from 'preact';

import { CalendarButton } from '@/components/ui/CalendarButton';
import { Chip } from '@/components/ui/Chip';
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
   class?: string;
};

export const DateToolbar = ({
   title,
   date,
   onChange,
   otherChoice,
   pickerTool,
   action,
   children,
   class: className,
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
               <Chip
                  isActive={isDayChosen && date === today}
                  class="date-picker__chip"
                  onClick={() => onChange(today)}
               >
                  Dnes
               </Chip>
               <Chip
                  isActive={isDayChosen && date === tomorrow}
                  class="date-picker__chip"
                  onClick={() => onChange(tomorrow)}
               >
                  Zítra
               </Chip>
               <CalendarButton
                  value={date}
                  onChange={onChange}
                  isActive={isDayChosen && isOtherDay}
                  class="date-picker__chip"
               />
               {pickerTool}
               {otherChoice && (
                  <Chip
                     isActive={otherChoice.isActive}
                     class="date-picker__chip"
                     onClick={otherChoice.onSelect}
                  >
                     {otherChoice.label}
                  </Chip>
               )}
            </div>
            {action && <div class="toolbar__action">{action}</div>}
            {children}
         </div>
      </div>
   );
};
