import '@/globals.css';

import { render } from 'preact';
import { LocationProvider } from 'preact-iso';

import { App } from '@/App';

const root = document.getElementById('app');
if (root) {
   render(
      <LocationProvider scope="/admin/">
         <App />
      </LocationProvider>,
      root,
   );
}
