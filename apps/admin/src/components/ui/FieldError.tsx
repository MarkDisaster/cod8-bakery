import { fieldErrorId } from '@lembas/shared/hooks/useFieldErrors';

export type FieldErrorProps = {
   /** The field's name (or id), see useFieldErrors. */
   fieldKey: string;
   message: string | undefined;
};

export const FieldError = ({ fieldKey, message }: FieldErrorProps) =>
   message ? (
      <p id={fieldErrorId(fieldKey)} class="field-error" role="alert">
         {message}
      </p>
   ) : null;
