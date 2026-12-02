import { GENERIC_ERROR_MESSAGE } from '@lembas/shared/api/apiError';

export const errorMessage = (error: unknown) =>
   error instanceof Error ? error.message : GENERIC_ERROR_MESSAGE;
