export type OrderAttempt = {
   content: string;
   clientKey: string;
};

/**
 * Resubmitting exactly the same order (a retry after a timeout or a dropped connection) reuses
 * the idempotency key, so the server cannot create it twice; any change makes it a new order
 * with a new key.
 */
export const nextOrderAttempt = (order: unknown, previous: OrderAttempt | null): OrderAttempt => {
   const content = JSON.stringify(order);
   return previous?.content === content ? previous : { content, clientKey: crypto.randomUUID() };
};
