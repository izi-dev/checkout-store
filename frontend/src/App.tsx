import { CheckoutFlow } from './features/checkout/CheckoutFlow';
import { ProductPage } from './features/products/ProductPage';
import { AuthorFooter } from './shared/ui/AuthorFooter';

export function App() {
  return (
    <div className="app">
      <header className="app__header">
        <span className="app__brand">Checkout Store</span>
      </header>
      <main className="app__main">
        <ProductPage />
      </main>
      <AuthorFooter />
      <CheckoutFlow />
    </div>
  );
}
