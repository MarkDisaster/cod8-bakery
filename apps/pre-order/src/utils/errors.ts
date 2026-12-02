import { ApiError, GENERIC_ERROR_MESSAGE } from '@lembas/shared/api/apiError';

/** Only an ApiError is worded for customers; any other failure gets the generic text. */
export const errorMessage = (error: unknown) =>
   error instanceof ApiError ? error.message : GENERIC_ERROR_MESSAGE;
