import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router';
import { App } from './App.tsx';
import { loadCart, persistCart, syncAcrossTabs } from './store/cartStorage.ts';
import { createAppStore } from './store/index.ts';
import '@fontsource-variable/inter';
import './index.css';

// The cart opens as the browser kept it, is saved on every change, and follows the other tabs.
const store = createAppStore({ cart: loadCart() });
persistCart(store);
syncAcrossTabs(store);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </Provider>
  </StrictMode>,
);
