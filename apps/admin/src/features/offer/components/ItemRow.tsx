// Name and price of an item linked to the POS are read-only, and such an item cannot be deleted
// here: the next sync would bring it back. It is taken off the website by unticking both
// "Stálá nabídka" and "Dnes pečeme".

import type { FieldErrors } from '@lembas/shared/hooks/useFieldErrors';
import { formatPrice } from '@lembas/shared/utils/format';

import type { MenuItem, ProductLink } from '@/api/types';
import { FieldError } from '@/components/ui/FieldError';
import { WHOLE_NUMBER } from '@/constants/inputPatterns';
import { isOnBoard } from '@/features/offer/utils/menuState';
import { cn } from '@/utils/cn';

const posNameLabel = (name: string) => `pokladna: ${name}`;

const NOT_IN_POS = 'není v pokladně';

const WHOLE_NUMBER_VALUE = /^\d+$/;

const rowControlLabel = (item: string, control: string) => `${item}: ${control}`;

export type ItemRowProps = {
   idPrefix: string;
   fields: FieldErrors;
   item: MenuItem;
   isFirst: boolean;
   isLast: boolean;
   categoryName: string;
   categoryNames: string[];
   posLink: ProductLink | undefined;
   onChange: (patch: Partial<MenuItem>) => void;
   onMove: (offset: -1 | 1) => void;
   onMoveToCategory: (name: string) => void;
   onRemove: () => void;
};

export const ItemRow = ({
   idPrefix,
   fields,
   item,
   isFirst,
   isLast,
   categoryName,
   categoryNames,
   posLink,
   onChange,
   onMove,
   onMoveToCategory,
   onRemove,
}: ItemRowProps) => {
   const label = item.nazev || 'Položka';
   const nameId = `${idPrefix}-name`;
   const priceId = `${idPrefix}-price`;
   // Off the website altogether: everything but the two switches that bring it back is dimmed.
   const isHidden = Boolean(item.skryto) && !isOnBoard(item);
   const dimmableCell = (modifiers: string) =>
      cn('table__cell', modifiers, isHidden && 'table__cell--dimmed');

   return (
      <tr class={cn('table__row', isLast && 'table__row--last')}>
         <td class="table__cell table__cell--center table__cell--web" data-label="Stálá nabídka">
            <label class="tick">
               <input
                  type="checkbox"
                  checked={!item.skryto}
                  aria-label={rowControlLabel(label, 'Stálá nabídka')}
                  onChange={(event) => onChange({ skryto: !event.currentTarget.checked })}
               />
            </label>
         </td>
         <td class="table__cell table__cell--center table__cell--board" data-label="Dnes pečeme">
            <label class="tick">
               <input
                  type="checkbox"
                  checked={isOnBoard(item)}
                  aria-label={rowControlLabel(label, 'Dnes pečeme')}
                  onChange={(event) => onChange({ tabule: event.currentTarget.checked })}
               />
            </label>
         </td>
         <td class={dimmableCell('table__cell--name')}>
            {posLink ? (
               <div class="readonly-name">{item.nazev}</div>
            ) : (
               <>
                  <input
                     id={nameId}
                     class="input"
                     required
                     value={item.nazev}
                     aria-label={rowControlLabel(label, 'Název')}
                     data-error="Vyplňte název položky."
                     {...fields.describe(nameId)}
                     onInput={(event) => onChange({ nazev: event.currentTarget.value })}
                  />
                  <FieldError fieldKey={nameId} message={fields.errors[nameId]} />
               </>
            )}
            <div class="muted mini item-row__pos">
               {posLink ? posNameLabel(posLink.name) : NOT_IN_POS}
               {posLink && !posLink.in_pos && (
                  <span class="badge badge--cancelled">{NOT_IN_POS}</span>
               )}
            </div>
         </td>
         <td class={dimmableCell('table__cell--tag col-tag')} data-label="Štítek">
            <input
               class="input"
               value={item.stitek ?? ''}
               placeholder="např. kvas"
               aria-label={rowControlLabel(label, 'Štítek')}
               onInput={(event) => onChange({ stitek: event.currentTarget.value })}
            />
         </td>
         <td class={dimmableCell('table__cell--desc')} data-label="Popis">
            <input
               class="input"
               value={item.popis ?? ''}
               placeholder="např. 600 g"
               aria-label={rowControlLabel(label, 'Popis')}
               onInput={(event) => onChange({ popis: event.currentTarget.value })}
            />
         </td>
         <td class={dimmableCell('table__cell--num table__cell--price')}>
            {posLink ? (
               <span title="Cena z pokladny KASAmax — mění se v Backoffice">
                  {formatPrice(Number(item.cena))}
               </span>
            ) : (
               <>
                  <input
                     id={priceId}
                     class="input input--price table__input"
                     type="text"
                     inputMode="numeric"
                     pattern={WHOLE_NUMBER}
                     autoComplete="off"
                     required
                     value={item.cena}
                     aria-label={rowControlLabel(label, 'Cena')}
                     data-error="Vyplňte cenu, 0 Kč nebo víc."
                     {...fields.describe(priceId)}
                     onInput={(event) => {
                        const { value } = event.currentTarget;
                        if (value === '' || WHOLE_NUMBER_VALUE.test(value)) {
                           onChange({ cena: value === '' ? '' : Number(value) });
                        } else {
                           // Only whole numbers are taken; anything else is put back at once
                           // rather than at the next render.
                           event.currentTarget.value = String(item.cena);
                        }
                     }}
                  />
                  <FieldError fieldKey={priceId} message={fields.errors[priceId]} />
               </>
            )}
         </td>
         <td class={dimmableCell('table__cell--category col-category')} data-label="Kategorie">
            <select
               class="input"
               value={categoryName}
               aria-label={rowControlLabel(label, 'Kategorie')}
               onChange={(event) => onMoveToCategory(event.currentTarget.value)}
            >
               {categoryNames.map((name) => (
                  <option key={name} value={name}>
                     {name}
                  </option>
               ))}
            </select>
         </td>
         <td class={dimmableCell('table__cell--tools')}>
            <div class="row-tools">
               <button
                  type="button"
                  class="icon-btn"
                  title="Posunout výš"
                  aria-label={rowControlLabel(label, 'Posunout výš')}
                  disabled={isFirst}
                  onClick={() => onMove(-1)}
               >
                  ↑
               </button>
               <button
                  type="button"
                  class="icon-btn"
                  title="Posunout níž"
                  aria-label={rowControlLabel(label, 'Posunout níž')}
                  disabled={isLast}
                  onClick={() => onMove(1)}
               >
                  ↓
               </button>
               {!posLink && (
                  <button
                     type="button"
                     class="icon-btn"
                     title="Smazat (není v pokladně)"
                     aria-label={rowControlLabel(label, 'Smazat (není v pokladně)')}
                     onClick={onRemove}
                  >
                     ×
                  </button>
               )}
            </div>
         </td>
      </tr>
   );
};
