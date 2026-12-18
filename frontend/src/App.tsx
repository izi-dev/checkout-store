import { AddedToast } from './features/cart/AddedToast';
import { CartButton } from './features/cart/CartButton';
import { CartDrawer } from './features/cart/CartDrawer';
import { LazyCheckout } from './features/checkout/LazyCheckout';
import { CatalogPage } from './features/products/CatalogPage';
import { AboutSection } from './shared/ui/AboutSection';
import { AuthorFooter } from './shared/ui/AuthorFooter';
import { Hero } from './shared/ui/Hero';

export function App() {
  return (
    <div className="app">
      <a className="skip-link" href="#contenido">
        Saltar al contenido
      </a>
      <p className="announcement">
        Envíos a toda Colombia <span aria-hidden="true">·</span> Ambiente de pruebas: no se hacen cobros
        reales
      </p>
      <header className="header">
        <div className="header__inner container">
          <a className="brand" href="/" aria-label="Checkout Store, inicio">
            <span className="brand__mark" aria-hidden="true" />
            checkout<span className="brand__accent">store</span>
          </a>
          <nav className="header__nav" aria-label="Principal">
            <a href="#catalogo">Tienda</a>
            <a href="#sobre-mi">Sobre mí</a>
          </nav>
          <div className="header__actions">
            <CartButton />
          </div>
        </div>
      </header>
      <main id="contenido" tabIndex={-1}>
        <Hero />
        <CatalogPage />
      </main>
      <AboutSection />
      <AuthorFooter />
      <CartDrawer />
      <AddedToast />
      <LazyCheckout />
    </div>
  );
}
