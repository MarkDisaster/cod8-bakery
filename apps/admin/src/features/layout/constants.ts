import type { FunctionComponent } from 'preact';

import { BagIcon } from '@/components/ui/icons/BagIcon';
import { ClipboardIcon } from '@/components/ui/icons/ClipboardIcon';
import { ClockIcon } from '@/components/ui/icons/ClockIcon';
import { ListIcon } from '@/components/ui/icons/ListIcon';
import { PencilIcon } from '@/components/ui/icons/PencilIcon';
import { TagIcon } from '@/components/ui/icons/TagIcon';
import type { ScreenId } from '@/constants/screens';

export type Destination = {
   id: ScreenId;
   /** The screen's title: the top app bar and the wide navigation show it. */
   label: string;
   /** Fits the bottom navigation bar, a fifth of a phone's width. */
   short: string;
   Icon: FunctionComponent;
   /** The bottom navigation bar holds at most five destinations; the rest open from "Více". */
   isInBottomBar: boolean;
};

export const DESTINATIONS: ReadonlyArray<Destination> = [
   { id: 'pickup', label: 'K výdeji', short: 'Výdej', Icon: BagIcon, isInBottomBar: true },
   {
      id: 'new-order',
      label: 'Nová objednávka',
      short: 'Objednávka',
      Icon: PencilIcon,
      isInBottomBar: true,
   },
   { id: 'quotas', label: 'Plán pečení', short: 'Plán', Icon: ListIcon, isInBottomBar: true },
   {
      id: 'production',
      label: 'Výrobní list',
      short: 'Výroba',
      Icon: ClipboardIcon,
      isInBottomBar: true,
   },
   {
      id: 'opening-hours',
      label: 'Otevírací doba',
      short: 'Hodiny',
      Icon: ClockIcon,
      isInBottomBar: false,
   },
   { id: 'offer', label: 'Nabídka na webu', short: 'Nabídka', Icon: TagIcon, isInBottomBar: false },
];
