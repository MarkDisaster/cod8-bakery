import { useState } from 'preact/hooks';

type FieldMessages = Record<string, string>;

type FieldAria = {
   'aria-invalid'?: 'true';
   'aria-describedby'?: string;
};

const keyOf = (element: Element) =>
   element.getAttribute('name') || element.getAttribute('id') || '';

const isField = (
   element: Element,
): element is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement =>
   element instanceof HTMLInputElement ||
   element instanceof HTMLSelectElement ||
   element instanceof HTMLTextAreaElement;

/** Scrolls only when the field is off screen or under something else, such as a sticky header. */
const bringIntoView = (element: Element) => {
   const { left, top, width, height } = element.getBoundingClientRect();
   if (document.elementFromPoint(left + width / 2, top + height / 2) !== element) {
      element.scrollIntoView({ block: 'center' });
   }
};

export const fieldErrorId = (key: string) => `${key}-error`;

/**
 * The form has `novalidate`: the browser's own constraints still decide what is invalid, and
 * each field carries its message in `data-error`. A field is identified by its `name`, or `id`
 * when it has none.
 */
export const useFieldErrors = () => {
   const [errors, setErrors] = useState<FieldMessages>({});

   /**
    * The field is not focused: on a tablet or phone that opens the keyboard over the messages
    * just shown.
    */
   const show = (form: HTMLFormElement, found: FieldMessages) => {
      setErrors(found);
      const first = [...form.elements].find((element) => keyOf(element) in found);
      if (first) {
         bringIntoView(first);
      }
   };

   const validate = (form: HTMLFormElement) => {
      const found: FieldMessages = {};
      for (const element of form.elements) {
         const key = keyOf(element);
         if (
            isField(element) &&
            element.dataset.error &&
            !element.validity.valid &&
            !(key in found)
         ) {
            found[key] = element.dataset.error;
         }
      }
      show(form, found);
      return Object.keys(found).length === 0;
   };

   const clear = (event: Event) => {
      const key = event.target instanceof Element ? keyOf(event.target) : '';
      if (key in errors) {
         setErrors(({ [key]: _cleared, ...rest }) => rest);
      }
   };

   const describe = (key: string): FieldAria =>
      errors[key] ? { 'aria-invalid': 'true', 'aria-describedby': fieldErrorId(key) } : {};

   return { errors, validate, show, clear, describe };
};

export type FieldErrors = ReturnType<typeof useFieldErrors>;
