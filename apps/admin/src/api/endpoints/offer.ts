import { ApiError, GENERIC_ERROR_MESSAGE } from '@lembas/shared/api/apiError';

import { bakery, request } from '@/api/apiClient';
import { pb } from '@/api/pocketbase';
import type {
   ContentRecord,
   ContentUpdate,
   PosStatus,
   ProductLink,
   PublishInput,
   PublishResult,
   SyncSummary,
} from '@/api/types';

export const offerApi = {
   syncPos: () => bakery<SyncSummary>('/staff/pos/sync', { method: 'POST' }),
   getPosStatus: () => bakery<PosStatus>('/staff/pos/status'),
   publishProduct: (productId: string, input: PublishInput) =>
      bakery<PublishResult>(`/staff/products/${encodeURIComponent(productId)}/publish`, {
         method: 'POST',
         body: input,
      }),
   dismissProduct: (productId: string) =>
      bakery(`/staff/products/${encodeURIComponent(productId)}/dismiss`, { method: 'POST' }),

   getContent: async () => {
      const { items } = await request((options) =>
         pb.collection('obsah').getList<ContentRecord>(1, 1, options),
      );
      const [record] = items;
      if (!record) {
         throw new ApiError(GENERIC_ERROR_MESSAGE);
      }
      return record;
   },
   saveContent: (id: string, content: ContentUpdate) =>
      request((options) => pb.collection('obsah').update(id, content, options)),
   listProductLinks: async () => {
      const { items } = await request((options) =>
         pb.collection('products').getList<ProductLink>(1, 500, {
            ...options,
            fields: 'web_name,name,pos_id,in_pos',
         }),
      );
      return items;
   },
};
