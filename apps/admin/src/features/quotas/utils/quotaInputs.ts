import type { DefaultDayProduct, QuotaValues } from '@/api/types';

/** Input values of one product; '' means "not baked". */
export type QuotaInput = {
   preorder: string;
   counter: string;
};

export type QuotaInputs = Record<string, QuotaInput>;

export const toQuotaInputs = (products: DefaultDayProduct[]): QuotaInputs =>
   Object.fromEntries(
      products.map((product) => [
         product.productId,
         {
            preorder: product.preorderLimit ? String(product.preorderLimit) : '',
            counter: product.counterExtra ? String(product.counterExtra) : '',
         },
      ]),
   );

/** What a quota form saves; also what it compares to tell whether anything changed ('' = 0). */
export const toQuotaValues = (products: DefaultDayProduct[], inputs: QuotaInputs): QuotaValues[] =>
   products.map(({ productId }) => ({
      productId,
      preorderLimit: Number(inputs[productId].preorder) || 0,
      counterExtra: Number(inputs[productId].counter) || 0,
   }));
