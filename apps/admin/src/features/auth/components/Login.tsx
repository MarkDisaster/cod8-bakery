import { useFieldErrors } from '@lembas/shared/hooks/useFieldErrors';
import type { TargetedSubmitEvent } from 'preact';
import { useState } from 'preact/hooks';

import { authApi } from '@/api/endpoints/auth';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Notice } from '@/components/ui/Notice';
import { errorMessage } from '@/utils/errors';

/** Signing in fills the SDK's auth store; the app switches to the screens on its own. */
export const Login = () => {
   const [error, setError] = useState<string | null>(null);
   const [isSubmitting, setIsSubmitting] = useState(false);
   const fields = useFieldErrors();

   const handleSubmit = async (event: TargetedSubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = event.currentTarget;
      if (!fields.validate(form)) {
         return;
      }
      const data = new FormData(form);
      setIsSubmitting(true);
      setError(null);
      try {
         await authApi.login(String(data.get('email')), String(data.get('password')));
      } catch (loginError) {
         setError(errorMessage(loginError));
         setIsSubmitting(false);
      }
   };

   return (
      <Card class="login">
         <h1 class="login__title">Pekařství Lembas</h1>
         <p class="login__intro muted">Objednávky předem — přihlášení personálu</p>
         {error && <Notice variant="error">{error}</Notice>}
         <form class="login__form" noValidate onSubmit={handleSubmit} onInput={fields.clear}>
            <Field label="E-mail" htmlFor="email" errorKey="email" error={fields.errors.email}>
               <Input
                  id="email"
                  name="email"
                  type="email"
                  required
                  autoComplete="username"
                  data-error="Vyplňte e-mail ve tvaru jmeno@domena.cz."
                  {...fields.describe('email')}
               />
            </Field>
            <Field
               label="Heslo"
               htmlFor="password"
               errorKey="password"
               error={fields.errors.password}
            >
               <Input
                  id="password"
                  name="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  data-error="Vyplňte heslo."
                  {...fields.describe('password')}
               />
            </Field>
            <Button type="submit" disabled={isSubmitting}>
               Přihlásit
            </Button>
         </form>
      </Card>
   );
};
