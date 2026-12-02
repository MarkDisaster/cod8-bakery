import { offerApi } from '@/api/endpoints/offer';
import { WhenReady } from '@/components/common/WhenReady';
import type { ScreenProps } from '@/constants/screens';
import { OfferEditor } from '@/features/offer/components/OfferEditor';
import { useAsync } from '@/hooks/useAsync';

const loadOffer = async () => {
   const [record, links, posStatus] = await Promise.all([
      offerApi.getContent(),
      offerApi.listProductLinks(),
      offerApi.getPosStatus(),
   ]);
   return { record, links, posStatus };
};

export const OfferPage = ({ onSaved }: ScreenProps) => {
   const state = useAsync(loadOffer);

   const handleSaved = (message: string) => {
      onSaved(message);
      state.reload();
   };

   return (
      <WhenReady state={state}>
         {({ record, links, posStatus }) => (
            <OfferEditor
               record={record}
               initialLinks={links}
               initialPosStatus={posStatus}
               onSaved={handleSaved}
            />
         )}
      </WhenReady>
   );
};
