import './AuthorFooter.css';

/** Store footer with the author credits. */
export function AuthorFooter() {
  return (
    <footer className="footer">
      <div className="footer__inner container">
        <div className="footer__brand">
          <p className="brand brand--footer">
            <span className="brand__mark" aria-hidden="true" />
            checkout<span className="brand__accent">store</span>
          </p>
          <p className="footer__note">
            Tienda de demostración. Los pagos usan el ambiente de pruebas (sandbox).
          </p>
        </div>
        <div className="footer__author">
          <p className="footer__name">
            Desarrollado por <strong>Freddy Vargas</strong>
          </p>
          <p className="footer__role">Desarrollador Full Stack</p>
          <nav className="footer__links" aria-label="Enlaces del pie de página">
            <a href="https://fvargas.dezeo.cloud" target="_blank" rel="noopener noreferrer">
              fvargas.dezeo.cloud
            </a>
            <a href="https://www.linkedin.com/in/fvargas29" target="_blank" rel="noopener noreferrer">
              LinkedIn
            </a>
            <a href="https://github.com/izi-dev/checkout-store" target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
          </nav>
        </div>
      </div>
      <p className="footer__legal container">© {new Date().getFullYear()} Checkout Store</p>
    </footer>
  );
}
