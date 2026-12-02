import type { SaleDay } from '@/api/types';
import { closedDayStatus, dayHint } from '@/features/day-picker/utils/dayStatus';
import type { AppState } from '@/store/appStore';
import type { OrderActions } from '@/store/orderActions';
import { formatDeadline, formatPickupDay } from '@/utils/format';

const ordersUntil = (deadline: string) => `objednávky do ${deadline}`;

type DayButtonProps = {
   day: SaleDay;
   isSelected: boolean;
   onSelect: (date: string) => void;
};

const DayButton = ({ day, isSelected, onSelect }: DayButtonProps) => {
   const label = formatPickupDay(day.date);

   return (
      <button
         type="button"
         class="po-day"
         aria-pressed={isSelected}
         onClick={() => onSelect(day.date)}
      >
         {label.primary}
         {day.isOpen && label.secondary && (
            <small class="po-day__detail"> ({label.secondary})</small>
         )}
         {day.isOpen && isSelected && day.orderDeadline && (
            <small class="po-day__detail">
               {' '}
               · {ordersUntil(formatDeadline(day.orderDeadline))}
            </small>
         )}
         {!day.isOpen && <small class="po-day__detail"> · {closedDayStatus(day)}</small>}
      </button>
   );
};

export type DayPickerProps = {
   state: AppState;
   actions: OrderActions;
};

export const DayPicker = ({ state, actions }: DayPickerProps) => {
   const status = state.status.value;
   const days = state.days.value;
   const error = state.error.value;

   if (status === 'unavailable') {
      return null;
   }
   if (status === 'ready' && days.length === 0) {
      return (
         <div class="po-day-picker">
            <p class="po-hint">
               Objednávky předem teď nepřijímáme — pečivo koupíte přímo v pekárně.
            </p>
         </div>
      );
   }

   return (
      <div class="po-day-picker">
         <div class="po-days" role="group" aria-label="Den vyzvednutí">
            {days.map((day) => (
               <DayButton
                  key={day.date}
                  day={day}
                  isSelected={day.date === state.selectedDate.value}
                  onSelect={actions.selectDate}
               />
            ))}
         </div>
         <p class={error ? 'po-hint po-hint--error' : 'po-hint'} aria-live="polite">
            {error || dayHint(state.availability.value)}
         </p>
         {error && (
            <button type="button" class="po-retry" onClick={actions.refreshAvailability}>
               Zkusit znovu
            </button>
         )}
      </div>
   );
};
