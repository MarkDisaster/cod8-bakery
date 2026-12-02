// Orders are split by pickup window so the first batch covers the early customers.

import type { PickupWindow } from '@lembas/shared/api/types';
import { PRAGUE_TIME_ZONE } from '@lembas/shared/utils/format';
import { useEffect, useRef } from 'preact/hooks';

import type { ProductionRow } from '@/api/types';
import { Card } from '@/components/ui/Card';
import { groupConsecutiveByCategory } from '@/utils/categoryGroups';
import { cn } from '@/utils/cn';
import { formatDayFull } from '@/utils/format';

const arrivalColumn = (window: string) => `Přijdou ${window}`;

const orderedTotal = (pieces: number) => `Objednáno celkem ${pieces} ks.`;

const printedAtText = (printedAt: string) => ` Vytištěno ${printedAt}.`;

const printTimeFormat = new Intl.DateTimeFormat('cs-CZ', {
   timeZone: PRAGUE_TIME_ZONE,
   dateStyle: 'short',
   timeStyle: 'medium',
});

type Column = {
   key: string;
   label: string;
   className?: string;
};

export type ProductionSheetProps = {
   /** The day the sheet is baked for, as "YYYY-MM-DD". */
   date: string;
   rows: ProductionRow[];
   pickupWindows: PickupWindow[];
};

export const ProductionSheet = ({ date, rows, pickupWindows }: ProductionSheetProps) => {
   const printedAtRef = useRef<HTMLSpanElement>(null);
   const orderedPieces = rows.reduce((sum, row) => sum + row.ordered, 0);
   const columns: Column[] = [
      { key: 'name', label: 'Pečivo' },
      ...pickupWindows.map((window) => ({
         key: `window:${window.id}`,
         label: arrivalColumn(window.label),
         className: 'table__header--num',
      })),
      { key: 'ordered', label: 'Objednáno', className: 'table__header--num' },
      { key: 'counter', label: 'Na pult', className: 'table__header--num' },
      {
         key: 'total',
         label: 'Upéct celkem',
         className: 'table__header--num table__header--pinned',
      },
   ];

   // The print time is written straight into the DOM when the sheet is printed (the button or
   // Ctrl+P). A state update would be too late: it renders in a microtask, and `window.print()`
   // called from a click handler lays the page out before any microtask runs.
   useEffect(() => {
      const stampPrintTime = () => {
         if (printedAtRef.current) {
            printedAtRef.current.textContent = printedAtText(printTimeFormat.format(new Date()));
         }
      };
      window.addEventListener('beforeprint', stampPrintTime);
      return () => window.removeEventListener('beforeprint', stampPrintTime);
   }, []);

   return (
      <Card>
         {/* The date picker is not printed, so the sheet itself says which day it is for. */}
         <h2 class="card__title">{formatDayFull(date)}</h2>
         {/* Seven columns don't fit a third of a tablet: the table scrolls, not the page. A
             scrollable region is focusable and named, so keyboard users can scroll it too. */}
         {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- scroll container, as the rule's docs prescribe: https://github.com/jsx-eslint/eslint-plugin-jsx-a11y/blob/main/docs/rules/no-noninteractive-tabindex.md */}
         <div class="table-scroll" role="region" aria-label="Výrobní list" tabIndex={0}>
            <table class="table">
               <thead class="table__head">
                  <tr>
                     {columns.map(({ key, label, className }) => (
                        <th key={key} scope="col" class={cn('table__header', className)}>
                           {label}
                        </th>
                     ))}
                  </tr>
               </thead>
               {groupConsecutiveByCategory(rows).map(({ category, items }, index) => (
                  <tbody key={`${index}:${category}`}>
                     <tr>
                        <th
                           scope="rowgroup"
                           colSpan={columns.length}
                           class="table__header table__group-heading"
                        >
                           {category}
                        </th>
                     </tr>
                     {items.map((row) => (
                        <tr key={row.productId} class="table__row">
                           <td class="table__cell big">{row.name}</td>
                           {pickupWindows.map((window) => (
                              <td class="table__cell table__cell--num muted" key={window.id}>
                                 {row.byPickupWindow[window.id] || '·'}
                              </td>
                           ))}
                           <td class="table__cell table__cell--num">{row.ordered}</td>
                           <td class="table__cell table__cell--num">{row.counterExtra}</td>
                           <td class="table__cell table__cell--num table__cell--pinned big">
                              {row.total}
                           </td>
                        </tr>
                     ))}
                  </tbody>
               ))}
            </table>
         </div>
         <p class="muted">
            {orderedTotal(orderedPieces)}
            <span ref={printedAtRef} />
         </p>
      </Card>
   );
};
