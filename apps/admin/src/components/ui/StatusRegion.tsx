import type { Message } from '@/components/ui/Notice';
import { Notice } from '@/components/ui/Notice';

export type StatusRegionProps = {
   message: Message | null;
};

/**
 * A live region must be in the DOM before its message is put into it, so it stays mounted and
 * only its content changes.
 */
export const StatusRegion = ({ message }: StatusRegionProps) => (
   <div role="status">
      {message && (
         <Notice variant={message.variant} isLive={false}>
            {message.text}
         </Notice>
      )}
   </div>
);
