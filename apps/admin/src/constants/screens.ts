export type ScreenId = 'offer' | 'pickup' | 'new-order' | 'quotas' | 'production' | 'opening-hours';

export const screenUrl = (id: ScreenId) => `/admin/${id}`;

export type ScreenProps = {
   date: string;
   onDateChange: (date: string) => void;
   onSaved: (message: string) => void;
};
