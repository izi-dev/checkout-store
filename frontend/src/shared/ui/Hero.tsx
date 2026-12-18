import { ArrowRightIcon, ReturnIcon, ShieldIcon, TruckIcon } from './icons';
import { ProductImage } from './ProductImage';
import './Hero.css';

const HERO_PHOTO = 'https://images.unsplash.com/photo-1546435770-a3e426bf472b';

const PERKS = [
  { title: 'Envío a todo el país', text: 'Sigue tu pedido en cada paso', Icon: TruckIcon },
  { title: 'Pago protegido', text: 'Tu tarjeta se tokeniza, nunca la guardamos', Icon: ShieldIcon },
  { title: '30 días para cambios', text: 'Y 12 meses de garantía', Icon: ReturnIcon },
];

export function Hero() {
  return (
    <>
      <section className="hero container" aria-labelledby="hero-title">
        <div className="hero__content">
          <p className="eyebrow">Nueva temporada</p>
          <h1 id="hero-title" className="hero__title">
            Tecnología para tu día a día.
          </h1>
          <p className="hero__text">
            Audio, wearables, computación y hogar inteligente de marcas que te gustan, con hasta 17% de
            descuento.
          </p>
          <div className="hero__actions">
            <a className="button button--lg" href="#catalogo">
              Comprar ahora
              <ArrowRightIcon size={18} />
            </a>
            <a className="button button--ghost button--lg" href="?orden=price_asc#catalogo">
              Ver precios bajos
            </a>
          </div>
        </div>
        <div className="hero__media">
          <ProductImage
            src={HERO_PHOTO}
            alt="Audífonos inalámbricos sobre fondo de color"
            sizes="(min-width: 900px) 50vw, 100vw"
            ratio={0.8}
            priority
          />
          <div className="hero__tag" aria-hidden="true">
            <span>Más vendido</span>
            <strong>Audio inalámbrico</strong>
          </div>
        </div>
      </section>
      <ul className="perks container" aria-label="Beneficios">
        {PERKS.map(({ title, text, Icon }) => (
          <li key={title} className="perks__item">
            <span className="perks__icon">
              <Icon size={22} />
            </span>
            <div>
              <strong>{title}</strong>
              <span>{text}</span>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
