import { fieldErrorId } from '@lembas/shared/hooks/useFieldErrors';

export type FieldErrorProps = {
   fieldKey: string;
   message: string | undefined;
};

export const FieldError = ({ fieldKey, message }: FieldErrorProps) =>
   message ? (
      <p id={fieldErrorId(fieldKey)} class="po-field__error" role="alert">
         {message}
      </p>
   ) : null;
