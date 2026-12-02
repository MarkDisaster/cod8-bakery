import type { FieldErrors } from '@lembas/shared/hooks/useFieldErrors';

import type { MenuItem, ProductLink } from '@/api/types';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FieldError } from '@/components/ui/FieldError';
import { Input } from '@/components/ui/Input';
import { ItemRow } from '@/features/offer/components/ItemRow';
import type { EditorCategory } from '@/features/offer/utils/menuState';

const NAME_REQUIRED = 'Vyplňte název kategorie.';
const NAME_TAKEN = 'Kategorie s tímto názvem už existuje.';

export type CategoryCardProps = {
   idPrefix: string;
   fields: FieldErrors;
   category: EditorCategory;
   categoryNames: string[];
   posLinkByWebName: Map<string, ProductLink>;
   onRename: (name: string) => void;
   onAddItem: () => void;
   onChangeItem: (index: number, patch: Partial<MenuItem>) => void;
   onMoveItem: (index: number, offset: -1 | 1) => void;
   onMoveItemToCategory: (index: number, name: string) => void;
   onRemoveItem: (index: number) => void;
};

export const CategoryCard = ({
   idPrefix,
   fields,
   category,
   categoryNames,
   posLinkByWebName,
   onRename,
   onAddItem,
   onChangeItem,
   onMoveItem,
   onMoveItemToCategory,
   onRemoveItem,
}: CategoryCardProps) => {
   const nameId = `${idPrefix}-name`;
   // Items are moved between categories by name, so two categories must not share one.
   const name = category.nazev.trim();
   const isNameTaken =
      name !== '' && categoryNames.filter((other) => other.trim() === name).length > 1;

   return (
      <Card as="section">
         <div class="category-head">
            <Input
               ref={(element) => element?.setCustomValidity(isNameTaken ? NAME_TAKEN : '')}
               id={nameId}
               variant="inline"
               class="category-head__input"
               required
               value={category.nazev}
               aria-label="Název kategorie"
               data-error={isNameTaken ? NAME_TAKEN : NAME_REQUIRED}
               {...fields.describe(nameId)}
               onInput={(event) => onRename(event.currentTarget.value)}
            />
            <FieldError fieldKey={nameId} message={fields.errors[nameId]} />
         </div>
         <table class="table table--stack table--offer">
            <thead class="table__head">
               <tr>
                  <th scope="col" class="table__header table__header--center">
                     Stálá nabídka
                  </th>
                  <th scope="col" class="table__header table__header--center">
                     Dnes pečeme
                  </th>
                  <th scope="col" class="table__header">
                     Položka
                  </th>
                  <th scope="col" class="table__header">
                     Štítek
                  </th>
                  <th scope="col" class="table__header">
                     Popis
                  </th>
                  <th scope="col" class="table__header table__header--num">
                     Cena
                  </th>
                  <th scope="col" class="table__header">
                     Kategorie
                  </th>
                  <th scope="col" class="table__header">
                     <span class="visually-hidden">Úpravy</span>
                  </th>
               </tr>
            </thead>
            <tbody>
               {category.polozky.map((item, index) => (
                  <ItemRow
                     key={item.clientId}
                     idPrefix={`offer-${item.clientId}`}
                     fields={fields}
                     item={item}
                     isFirst={index === 0}
                     isLast={index === category.polozky.length - 1}
                     categoryName={category.nazev}
                     categoryNames={categoryNames}
                     posLink={posLinkByWebName.get(item.nazev)}
                     onChange={(patch) => onChangeItem(index, patch)}
                     onMove={(offset) => onMoveItem(index, offset)}
                     onMoveToCategory={(name) => onMoveItemToCategory(index, name)}
                     onRemove={() => onRemoveItem(index)}
                  />
               ))}
            </tbody>
         </table>
         <div class="card-actions">
            <Button
               variant="secondary"
               title="Jen pro položku, která není v pokladně (např. sezónní informace)"
               onClick={onAddItem}
            >
               + Položka mimo pokladnu
            </Button>
         </div>
      </Card>
   );
};
