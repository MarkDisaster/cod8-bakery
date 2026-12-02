import type { ClosedReason, OpeningHours } from '@lembas/shared/api/types';

export type SaleDay = {
   date: string;
   isOpen: boolean;
   closedReason: ClosedReason;
   orderDeadline: string;
};

export type SaleDays = {
   /** The shop's opening hours (Prague time). */
   openingHours: OpeningHours;
   /** Days the customer's details are kept after pickup. */
   retentionDays?: number;
   days: SaleDay[];
};
