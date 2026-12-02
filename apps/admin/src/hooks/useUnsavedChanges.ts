import { useEffect } from 'preact/hooks';

const DISCARD_QUESTION = 'Neuložené změny se ztratí. Pokračovat?';

// Forms with unsaved changes on the screen. Module state, because what discards them (the
// navigation, the day picker, signing out) lives in the app shell, outside the form.
let dirtyForms = 0;
// The address of the screen whose form became unsaved, to return to when Back is declined.
let dirtyUrl = '';

export const hasUnsavedChanges = () => dirtyForms > 0;

/** Nothing is unsaved, or the user agreed to lose it. */
export const confirmDiscard = () => !hasUnsavedChanges() || confirm(DISCARD_QUESTION);

/**
 * Guards a form's unsaved changes: while `isDirty`, the app shell asks before it leaves the
 * screen (`confirmDiscard`) and the browser asks before it closes or reloads the page.
 */
export const useUnsavedChanges = (isDirty: boolean) => {
   useEffect(() => {
      if (!isDirty) {
         return undefined;
      }
      const warnBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
      dirtyForms += 1;
      dirtyUrl = location.href;
      window.addEventListener('beforeunload', warnBeforeUnload);
      return () => {
         dirtyForms -= 1;
         window.removeEventListener('beforeunload', warnBeforeUnload);
      };
   }, [isDirty]);
};

// The browser's Back and Forward (the Android back gesture) change the address before anyone can
// object, and the router follows it from its own `popstate` listener. This one is registered
// first, when the module loads: declined, it puts the address back and stops the router's.
if (typeof window !== 'undefined') {
   window.addEventListener('popstate', (event) => {
      if (hasUnsavedChanges() && !confirm(DISCARD_QUESTION)) {
         history.pushState(null, '', dirtyUrl);
         event.stopImmediatePropagation();
      }
   });
}
