import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { App } from './App';
import { loadCheckoutState, persistCheckout } from './app/persistence';
import { makeStore } from './app/store';
import './index.css';

const checkout = loadCheckoutState();
const store = makeStore(checkout ? { checkout } : undefined);
persistCheckout(store);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </StrictMode>,
);
