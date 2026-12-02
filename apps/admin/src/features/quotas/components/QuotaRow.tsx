import type { FieldErrors } from '@lembas/shared/hooks/useFieldErrors';
import { formatPrice } from '@lembas/shared/utils/format';

import type { DefaultDayProduct } from '@/api/types';
import { FieldError } from '@/components/ui/FieldError';
import { Input } from '@/components/ui/Input';
import { WHOLE_NUMBER } from '@/constants/inputPatterns';
import type { QuotaInput } from '@/features/quotas/utils/quotaInputs';
import { cn } from '@/utils/cn';

const preorderLabel = (name: string) => `${name} na objednávky`;

const counterLabel = (name: string) => `${name} na pult`;

const WHOLE_NUMBER_ERROR = 'Jen celé číslo.';

/** Ordered and remaining pieces; with nothing ordered yet the narrow layout leaves them out. */
const statusCell = (ordered: number) =>
   cn('table__cell table__cell--num table__cell--status', ordered === 0 && 'table__cell--idle');

export type QuotaRowProps = {
   product: DefaultDayProduct;
   /**
    * Pieces already ordered for the day: the quota cannot go below them, and the row shows them
    * with what is left. Omitted for the default day, which has no orders.
    */
   ordered?: number;
   input: QuotaInput;
   onChange: (patch: Partial<QuotaInput>) => void;
   fields: FieldErrors;
   /** The table's last row, which has no bottom border when the table is stacked. */
   isLast: boolean;
};

export const QuotaRow = ({ product, ordered, input, onChange, fields, isLast }: QuotaRowProps) => {
   const preorderId = `preorder-${product.productId}`;
   const counterId = `counter-${product.productId}`;
   const preorderLimit = Number(input.preorder) || 0;
   const remaining = Math.max(0, preorderLimit - (ordered ?? 0));
   // A text input has no `min`, so the constraint is a custom validity. Text that is not a
   // number fails the pattern instead and gets the whole-number message.
   const isBelowOrdered =
      ordered !== undefined && /^\d+$/.test(input.preorder) && preorderLimit < ordered;
   const preorderError = isBelowOrdered ? `Objednáno už ${ordered} ks.` : WHOLE_NUMBER_ERROR;

   return (
      <tr class={cn('table__row', isLast && 'table__row--last')}>
         <td class="table__cell table__cell--name">
            {product.name}
            <div class="muted">{formatPrice(product.price)}</div>
         </td>
         <td class="table__cell table__cell--num">
            <Input
               ref={(element) => element?.setCustomValidity(isBelowOrdered ? preorderError : '')}
               id={preorderId}
               variant="inline"
               measure="qty"
               class="table__input"
               type="text"
               inputMode="numeric"
               pattern={WHOLE_NUMBER}
               autoComplete="off"
               placeholder="—"
               title={
                  ordered === undefined
                     ? undefined
                     : 'Kusy na objednávky nejde snížit pod už objednané.'
               }
               aria-label={preorderLabel(product.name)}
               data-error={preorderError}
               {...fields.describe(preorderId)}
               value={input.preorder}
               onInput={(event) => onChange({ preorder: event.currentTarget.value })}
            />
            <FieldError fieldKey={preorderId} message={fields.errors[preorderId]} />
         </td>
         <td class="table__cell table__cell--num">
            <Input
               id={counterId}
               variant="inline"
               measure="qty"
               class="table__input"
               type="text"
               inputMode="numeric"
               pattern={WHOLE_NUMBER}
               autoComplete="off"
               placeholder="—"
               aria-label={counterLabel(product.name)}
               data-error={WHOLE_NUMBER_ERROR}
               {...fields.describe(counterId)}
               value={input.counter}
               onInput={(event) => onChange({ counter: event.currentTarget.value })}
            />
            <FieldError fieldKey={counterId} message={fields.errors[counterId]} />
         </td>
         {ordered !== undefined && (
            <>
               <td class={statusCell(ordered)} data-label="Objednáno">
                  {ordered}
               </td>
               <td
                  class={cn(
                     statusCell(ordered),
                     preorderLimit !== 0 && remaining === 0 && 'is-zero',
                  )}
                  data-label="Zbývá"
               >
                  {preorderLimit ? remaining : '—'}
               </td>
            </>
         )}
      </tr>
   );
};
