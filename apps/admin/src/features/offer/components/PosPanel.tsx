import { formatPrice } from '@lembas/shared/utils/format';
import { useState } from 'preact/hooks';

import { offerApi } from '@/api/endpoints/offer';
import type { AwaitingProduct, PosStatus, PublishResult, SyncSummary } from '@/api/types';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Field } from '@/components/ui/Field';
import { IconButton } from '@/components/ui/IconButton';
import { Notice } from '@/components/ui/Notice';
import { Select } from '@/components/ui/Select';
import { cn } from '@/utils/cn';
import { errorMessage } from '@/utils/errors';
import { formatDateTime } from '@/utils/format';

const publishedMessage = ({ webName, category, onMenu, onBoard }: PublishResult) => {
   if (onMenu && onBoard) {
      return `${webName} je na webu v Dnes pečeme a ve Stálé nabídce (${category}). Doplňte popis a uložte.`;
   }
   if (onMenu) {
      return `${webName} je na webu ve Stálé nabídce (${category}). Doplňte popis a uložte.`;
   }
   return `${webName} je na webu v Dnes pečeme; ve Stálé nabídce není (uloženo skryté v kategorii ${category}). Doplňte popis a uložte.`;
};

const dismissedMessage = (name: string) => `„${name}“ se na webu zobrazovat nebude.`;

const syncedMessage = (summary: SyncSummary) =>
   `Načteno z pokladny: ${summary.itemCount} položek, změněno ${summary.updated}, nových ${summary.created}, cen na webu upraveno ${summary.pricesChanged}.`;

const statusText = (when: string, awaiting: number) =>
   awaiting > 0
      ? `Naposledy načteno: ${when} · Nové v pokladně – ${awaiting}`
      : `Naposledy načteno: ${when}`;

const goneFromPosMessage = (names: string) =>
   `V pokladně už není: ${names} — na webu se dá objednat jen to, co pokladna prodává.`;

const UNSAVED_CHANGES_QUESTION =
   'Neuložené změny nabídky se ztratí — pokladna mění nabídku na webu a ta se načte znovu. Pokračovat?';

/** What a panel action changes on the server, and so what the screen must read again. */
type ActionScope = 'content' | 'status';

/**
 * Runs a panel action and reports its confirmation, or shows its error in the panel. An action
 * that changes the website content asks first when the price list has unsaved changes.
 */
type RunAction = (scope: ActionScope, action: () => Promise<string>) => Promise<void>;

type AwaitingItemProps = {
   product: AwaitingProduct;
   categories: string[];
   run: RunAction;
};

const canPublish = (onMenu: boolean, onBoard: boolean, category: string) =>
   (onMenu || onBoard) && (!onMenu || Boolean(category));

/**
 * The category is preselected from the item's sales group in the POS when the website has a
 * category of that name.
 */
const AwaitingItem = ({ product, categories, run }: AwaitingItemProps) => {
   const [onBoard, setOnBoard] = useState(false);
   const [onMenu, setOnMenu] = useState(false);
   const [category, setCategory] = useState(() =>
      categories.includes(product.posCategory) ? product.posCategory : '',
   );
   const [isPending, setIsPending] = useState(false);

   const idPrefix = `pos-new-${product.productId}`;
   const isPublishable = canPublish(onMenu, onBoard, category);

   const runOnce = async (scope: ActionScope, action: () => Promise<string>) => {
      setIsPending(true);
      await run(scope, action);
      setIsPending(false);
   };

   const handlePublish = () =>
      runOnce('content', async () =>
         publishedMessage(
            await offerApi.publishProduct(product.productId, { category, onMenu, onBoard }),
         ),
      );

   const handleDismiss = () =>
      runOnce('status', async () => {
         await offerApi.dismissProduct(product.productId);
         return dismissedMessage(product.name);
      });

   return (
      <li class="pos-card">
         <div class="pos-card__head">
            <b class="pos-card__name">{product.name}</b>
            <span class="pos-card__price">{formatPrice(product.price)}</span>
         </div>
         <div class="pos-card__places" role="group" aria-label={`Kde zobrazit: ${product.name}`}>
            <Checkbox
               label="Dnes pečeme"
               checked={onBoard}
               onChange={(event) => setOnBoard(event.currentTarget.checked)}
            />
            <Checkbox
               label="Stálá nabídka"
               checked={onMenu}
               onChange={(event) => setOnMenu(event.currentTarget.checked)}
            />
         </div>
         {onMenu && (
            <Field label="Kategorie ve stálé nabídce" htmlFor={`${idPrefix}-category`}>
               <Select
                  id={`${idPrefix}-category`}
                  value={category}
                  onChange={(event) => setCategory(event.currentTarget.value)}
               >
                  <option value="">Vyberte kategorii…</option>
                  {categories.map((name) => (
                     <option key={name} value={name}>
                        {name}
                     </option>
                  ))}
               </Select>
            </Field>
         )}
         <div class="pos-card__actions">
            <Button
               class="pos-card__action"
               disabled={!isPublishable || isPending}
               onClick={handlePublish}
            >
               Zobrazit na webu
            </Button>
            <Button
               variant="secondary"
               class="pos-card__action"
               disabled={isPending}
               onClick={handleDismiss}
            >
               Nezobrazovat
            </Button>
         </div>
      </li>
   );
};

export type PosPanelProps = {
   status: PosStatus;
   categories: string[];
   /** Whether the price list below has edits that a reload of the content would discard. */
   hasUnsavedChanges: boolean;
   /** Publishing or syncing changed the website content: the screen reloads it. */
   onContentChanged: (message: string) => void;
   /** Only the POS status changed (an item kept off the website). */
   onStatusChanged: (message: string) => void;
};

export const PosPanel = ({
   status,
   categories,
   hasUnsavedChanges,
   onContentChanged,
   onStatusChanged,
}: PosPanelProps) => {
   const [isSyncing, setIsSyncing] = useState(false);
   const [error, setError] = useState<string | null>(null);

   const run: RunAction = async (scope, action) => {
      if (scope === 'content' && hasUnsavedChanges && !confirm(UNSAVED_CHANGES_QUESTION)) {
         return;
      }
      setError(null);
      try {
         const message = await action();
         if (scope === 'content') {
            onContentChanged(message);
         } else {
            onStatusChanged(message);
         }
      } catch (actionError) {
         setError(errorMessage(actionError));
      }
   };

   const handleSync = async () => {
      setIsSyncing(true);
      await run('content', async () => syncedMessage(await offerApi.syncPos()));
      setIsSyncing(false);
   };

   const lastSync = status.lastSync ? formatDateTime(status.lastSync.at) : 'zatím nikdy';

   return (
      <section
         class={cn('pos-panel', status.awaitingDecision.length > 0 && 'pos-panel--attention')}
         aria-label="Pokladna KASAmax"
      >
         <div class="pos-panel__head">
            <div>
               <h2 class="pos-panel__title">Pokladna KASAmax</h2>
               <div class="pos-panel__meta">
                  {statusText(lastSync, status.awaitingDecision.length)}
               </div>
            </div>
            <IconButton
               variant="surface"
               class={cn('pos-panel__sync', isSyncing && 'is-spinning')}
               title="Načíst z pokladny teď"
               label="Načíst z pokladny teď"
               disabled={isSyncing}
               onClick={handleSync}
            >
               <span class="pos-panel__sync-icon" aria-hidden="true">
                  ↻
               </span>
            </IconButton>
         </div>
         {error && <Notice variant="error">{error}</Notice>}
         {status.awaitingDecision.length > 0 && (
            <section class="pos-new" aria-label="Nové v pokladně">
               <ul class="pos-new__list">
                  {status.awaitingDecision.map((product) => (
                     <AwaitingItem
                        key={product.productId}
                        product={product}
                        categories={categories}
                        run={run}
                     />
                  ))}
               </ul>
            </section>
         )}
         {status.goneFromPos.length > 0 && (
            <Notice variant="warn">
               {goneFromPosMessage(status.goneFromPos.map((product) => product.webName).join(', '))}
            </Notice>
         )}
      </section>
   );
};
