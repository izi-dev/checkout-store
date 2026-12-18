import './AboutSection.css';

const STACK = [
  'NestJS',
  'React',
  'Redux Toolkit',
  'TanStack Query',
  'PostgreSQL',
  'Docker',
  'GitHub Actions',
];

const LINKS = [
  { href: 'https://fvargas.dezeo.cloud', label: 'Sitio web' },
  { href: 'https://www.linkedin.com/in/fvargas29', label: 'LinkedIn' },
  { href: 'https://github.com/izi-dev/checkout-store', label: 'Código del proyecto' },
];

/** About the author of this project. */
export function AboutSection() {
  return (
    <section id="sobre-mi" className="about" aria-labelledby="about-title">
      <div className="about__inner container">
        <div className="about__avatar" aria-hidden="true">
          FV
        </div>
        <div className="about__content">
          <p className="eyebrow">Sobre mí</p>
          <h2 id="about-title" className="about__title">
            Hola, soy Freddy Vargas
          </h2>
          <p className="about__summary">
            Desarrollador full stack. Hice esta tienda de punta a punta como prueba técnica: una API en NestJS
            con arquitectura hexagonal, el frontend en React, pagos con tarjeta tokenizada, un webhook firmado
            para confirmar los pagos, pruebas automatizadas y despliegue continuo.
          </p>
          <ul className="about__stack" aria-label="Tecnologías usadas en este proyecto">
            {STACK.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <nav className="about__links" aria-label="Contacto del autor">
            {LINKS.map((link) => (
              <a
                key={link.href}
                className="text-link"
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>
      </div>
    </section>
  );
}
