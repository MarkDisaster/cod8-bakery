import type { TargetedEvent } from 'preact';
import { useRef } from 'preact/hooks';

import { Chip } from '@/components/ui/Chip';
import { CalendarIcon } from '@/components/ui/icons/CalendarIcon';
import { formatDayShort } from '@/utils/format';

const LABEL = 'Vybrat datum';

export type CalendarButtonProps = {
   /** Selected day as "YYYY-MM-DD". */
   value: string;
   onChange: (date: string) => void;
   /** Pressed look plus the short date next to the icon, e.g. when no preset chip matches. */
   isActive?: boolean;
   class?: string;
};

/**
 * A visually hidden <input type="date"> holds the value. showPicker() needs transient user
 * activation, so it is called right in the click handler; browsers without it or that refuse
 * it get the input focused and clicked instead.
 */
export const CalendarButton = ({
   value,
   onChange,
   isActive = false,
   class: className,
}: CalendarButtonProps) => {
   const inputRef = useRef<HTMLInputElement>(null);
   const shortDate = isActive && value ? formatDayShort(value) : '';

   const openPicker = () => {
      const input = inputRef.current;
      if (!input) {
         return;
      }
      if ('showPicker' in HTMLInputElement.prototype) {
         try {
            input.showPicker();
            return;
         } catch {
            // NotAllowedError or SecurityError: use the focus fallback below.
         }
      }
      input.focus();
      input.click();
   };

   const handleInput = (event: TargetedEvent<HTMLInputElement>) => {
      const { value: next } = event.currentTarget;
      if (next) {
         onChange(next);
      }
   };

   return (
      <span class="calendar-button">
         <Chip
            isActive={isActive}
            hasIcon
            class={className}
            aria-label={shortDate ? `${LABEL}, zvoleno ${shortDate}` : LABEL}
            onClick={openPicker}
         >
            <CalendarIcon />
            {shortDate && <span aria-hidden="true">{shortDate}</span>}
         </Chip>
         <input
            ref={inputRef}
            type="date"
            class="calendar-button__input"
            value={value}
            tabIndex={-1}
            aria-hidden="true"
            onChange={handleInput}
         />
      </span>
   );
};
