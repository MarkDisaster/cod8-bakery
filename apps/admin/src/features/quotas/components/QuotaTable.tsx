import type { FieldErrors } from '@lembas/shared/hooks/useFieldErrors';

import type { DefaultDayProduct } from '@/api/types';
import { QuotaRow } from '@/features/quotas/components/QuotaRow';
import type { QuotaInput, QuotaInputs } from '@/features/quotas/utils/quotaInputs';
import { groupConsecutiveByCategory } from '@/utils/categoryGroups';
import { cn } from '@/utils/cn';

const PLAN_COLUMNS = [
   { label: 'Pečivo', isNumeric: false },
   { label: 'Na objednávky', isNumeric: true },
   { label: 'Na pult', isNumeric: true },
];

const ORDER_COLUMNS = [
   { label: 'Objednáno', isNumeric: true },
   { label: 'Zbývá', isNumeric: true },
];

export type QuotaTableProps = {
   /** With `ordered` for a day that can have orders; without it for the default day. */
   products: Array<DefaultDayProduct & { ordered?: number }>;
   inputs: QuotaInputs;
   onChange: (productId: string, patch: Partial<QuotaInput>) => void;
   fields: FieldErrors;
   hasOrders: boolean;
};

export const QuotaTable = ({ products, inputs, onChange, fields, hasOrders }: QuotaTableProps) => {
   const columns = hasOrders ? [...PLAN_COLUMNS, ...ORDER_COLUMNS] : PLAN_COLUMNS;
   const groups = groupConsecutiveByCategory(products);

   return (
      <table class="table table--stack table--quotas">
         <thead class="table__head">
            <tr>
               {columns.map(({ label, isNumeric }) => (
                  <th
                     key={label}
                     scope="col"
                     class={cn('table__header', isNumeric && 'table__header--num')}
                  >
                     {label}
                  </th>
               ))}
            </tr>
         </thead>
         {groups.map(({ category, items }, index) => (
            <tbody key={`${index}:${category}`}>
               <tr>
                  <th
                     scope="rowgroup"
                     colSpan={columns.length}
                     class="table__header table__group-heading"
                  >
                     {category}
                     {/* The narrow layout has no header row: each category names the two
                         columns instead. The inputs carry their own accessible names. */}
                     <span class="table__group-column" aria-hidden="true">
                        Na objednávky
                     </span>
                     <span class="table__group-column" aria-hidden="true">
                        Na pult
                     </span>
                  </th>
               </tr>
               {items.map((product, productIndex) => (
                  <QuotaRow
                     key={product.productId}
                     isLast={index === groups.length - 1 && productIndex === items.length - 1}
                     product={product}
                     ordered={hasOrders ? (product.ordered ?? 0) : undefined}
                     input={inputs[product.productId]}
                     onChange={(patch) => onChange(product.productId, patch)}
                     fields={fields}
                  />
               ))}
            </tbody>
         ))}
      </table>
   );
};
