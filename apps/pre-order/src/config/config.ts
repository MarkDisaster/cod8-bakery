export type PreOrderConfig = {
   apiUrl: string;
   pickupAddress: string;
   phone: string;
   privacyUrl: string;
};

export type ShopInfo = Omit<PreOrderConfig, 'apiUrl'>;

// Read from `<script type="application/json" id="pre-order-config">` in the host page, so the
// same build runs against a local, staging or production server.
const CONFIG_ELEMENT_ID = 'pre-order-config';

const isConfig = (value: unknown): value is PreOrderConfig =>
   typeof value === 'object' &&
   value !== null &&
   'apiUrl' in value &&
   typeof value.apiUrl === 'string';

export const readConfig = (): PreOrderConfig | null => {
   const element = document.getElementById(CONFIG_ELEMENT_ID);
   if (!element?.textContent) {
      return null;
   }
   try {
      const config: unknown = JSON.parse(element.textContent);
      return isConfig(config) ? config : null;
   } catch {
      return null;
   }
};
