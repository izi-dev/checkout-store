import './AuthorFooter.css';

/** Author credits shown at the bottom of every page. */
export function AuthorFooter() {
  return (
    <footer className="author-footer">
      <p className="author-footer__name">
        Desarrollado por <strong>Freddy Vargas</strong>
      </p>
      <p className="author-footer__role">
        Senior Full Stack Software Engineer &amp; Tech Lead · Node.js (NestJS), Go, React y AWS
      </p>
      <nav className="author-footer__links" aria-label="Contacto del autor">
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
    </footer>
  );
}
