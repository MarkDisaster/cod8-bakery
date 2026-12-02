// Saved into the existing `obsah` record in the shape the website already reads: `cenik` keeps
// per-item flags `skryto` (hidden from the price list) and `tabule` (on the board) — independent
// of each other — and `tabule.polozky` is derived from the ticked items on save. The board's
// date and note are the website's own content: they are saved back as they were.

import { useFieldErrors } from '@lembas/shared/hooks/useFieldErrors';
import type { TargetedSubmitEvent } from 'preact';
import { useMemo, useState } from 'preact/hooks';

import { offerApi } from '@/api/endpoints/offer';
import type { ContentRecord, PosStatus, ProductLink } from '@/api/types';
import { ScreenToolbar } from '@/components/common/ScreenToolbar';
import { Button } from '@/components/ui/Button';
import type { Message } from '@/components/ui/Notice';
import { StatusRegion } from '@/components/ui/StatusRegion';
import { CategoryCard } from '@/features/offer/components/CategoryCard';
import { PosPanel } from '@/features/offer/components/PosPanel';
import {
   addItem,
   countOnMenu,
   deriveBoardItems,
   moveItem,
   moveToCategory,
   removeItem,
   renameCategory,
   toComparableMenu,
   toMenu,
   toStoredMenu,
   updateItem,
   withoutEmptyRows,
} from '@/features/offer/utils/menuState';
import { useIsDirty } from '@/hooks/useIsDirty';
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges';
import { errorMessage } from '@/utils/errors';

const offerSavedMessage = (onMenu: number, onBoard: number) =>
   `Uloženo. Ve stálé nabídce: ${onMenu} položek, v „Dnes pečeme“: ${onBoard}.`;

export type OfferEditorProps = {
   record: ContentRecord;
   initialLinks: ProductLink[];
   initialPosStatus: PosStatus;
   /** The website content changed on the server: the screen reloads it with this confirmation. */
   onSaved: (message: string) => void;
};

export const OfferEditor = ({
   record,
   initialLinks,
   initialPosStatus,
   onSaved,
}: OfferEditorProps) => {
   const [menu, setMenu] = useState(() => toMenu(record.cenik));
   const [links, setLinks] = useState(initialLinks);
   const [posStatus, setPosStatus] = useState(initialPosStatus);
   const [message, setMessage] = useState<Message | null>(null);
   const [isSaving, setIsSaving] = useState(false);
   const fields = useFieldErrors();
   // Compared in the saved shape, so editor-only ids and empty draft rows don't count as changes.
   const isDirty = useIsDirty(toComparableMenu(menu));
   useUnsavedChanges(isDirty);

   const posLinkByWebName = useMemo(
      () =>
         new Map(
            links
               .filter((link) => link.pos_id && link.web_name)
               .map((link) => [link.web_name, link]),
         ),
      [links],
   );
   const categoryNames = menu.map((category) => category.nazev);

   /**
    * A POS action that left the website content alone (an item kept off the website): only the
    * POS status and links are read again, so unsaved edits of the price list stay.
    */
   const handlePosStatusChanged = async (text: string) => {
      try {
         const [nextStatus, nextLinks] = await Promise.all([
            offerApi.getPosStatus(),
            offerApi.listProductLinks(),
         ]);
         setPosStatus(nextStatus);
         setLinks(nextLinks);
         setMessage({ variant: 'ok', text });
      } catch (error) {
         setMessage({ variant: 'error', text: errorMessage(error) });
      }
   };

   const handleSubmit = async (event: TargetedSubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!fields.validate(event.currentTarget)) {
         return;
      }
      setIsSaving(true);
      setMessage(null);
      try {
         const cleanMenu = withoutEmptyRows(menu);
         const boardItems = deriveBoardItems(cleanMenu);
         await offerApi.saveContent(record.id, {
            cenik: toStoredMenu(cleanMenu),
            tabule: {
               datum: record.tabule?.datum ?? '',
               poznamka: record.tabule?.poznamka ?? '',
               polozky: boardItems,
            },
         });
         onSaved(offerSavedMessage(countOnMenu(cleanMenu), boardItems.length));
      } catch (error) {
         setMessage({ variant: 'error', text: errorMessage(error) });
         setIsSaving(false);
      }
   };

   return (
      <>
         <ScreenToolbar
            title="Nabídka na webu"
            action={
               <Button
                  type="submit"
                  form="offer-form"
                  class="toolbar__btn"
                  disabled={isSaving || !isDirty}
               >
                  Uložit nabídku
               </Button>
            }
         />
         <StatusRegion message={message} />
         <PosPanel
            status={posStatus}
            categories={categoryNames}
            hasUnsavedChanges={isDirty}
            onContentChanged={onSaved}
            onStatusChanged={handlePosStatusChanged}
         />
         <form id="offer-form" noValidate onSubmit={handleSubmit} onInput={fields.clear}>
            <p class="muted">
               Název a cena položek z pokladny se berou z KASAmax a mění se tam. „Stálá nabídka“ = v
               nabídce na webu (a lze ji objednat předem). „Dnes pečeme“ = na tabuli nahoře na webu,
               i když položka ve stálé nabídce není.
            </p>
            {menu.map((category, categoryIndex) => (
               <CategoryCard
                  key={categoryIndex}
                  idPrefix={`category-${categoryIndex}`}
                  fields={fields}
                  category={category}
                  categoryNames={categoryNames}
                  posLinkByWebName={posLinkByWebName}
                  onRename={(name) =>
                     setMenu((current) => renameCategory(current, categoryIndex, name))
                  }
                  onAddItem={() => setMenu((current) => addItem(current, categoryIndex))}
                  onChangeItem={(index, patch) =>
                     setMenu((current) => updateItem(current, categoryIndex, index, patch))
                  }
                  onMoveItem={(index, offset) =>
                     setMenu((current) => moveItem(current, categoryIndex, index, index + offset))
                  }
                  onMoveItemToCategory={(index, name) =>
                     setMenu((current) => moveToCategory(current, categoryIndex, index, name))
                  }
                  onRemoveItem={(index) =>
                     setMenu((current) => removeItem(current, categoryIndex, index))
                  }
               />
            ))}
         </form>
      </>
   );
};
