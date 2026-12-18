import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { App } from './App';
import { loadPersistedState, persistState } from './app/persistence';
import { createQueryClient } from './app/queryClient';
import { makeStore } from './app/store';
import '@fontsource-variable/inter';
import './index.css';

const store = makeStore(loadPersistedState());
persistState(store);
const queryClient = createQueryClient();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <Provider store={store}>
        <App />
      </Provider>
    </QueryClientProvider>
  </StrictMode>,
);
