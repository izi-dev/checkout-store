import { formatMoney } from '../../shared/utils/money';
import type { Product } from './product';

interface ProductCardProps {
  product: Product;
  onBuy: (productId: string) => void;
}

export function ProductCard({ product, onBuy }: ProductCardProps) {
  const soldOut = product.stock === 0;

  return (
    <article className="product-card" aria-labelledby={`product-${product.id}`}>
      <img
        className="product-card__image"
        src={product.imageUrl}
        alt={product.name}
        width={400}
        height={300}
        loading="lazy"
        decoding="async"
      />
      <div className="product-card__body">
        <h2 id={`product-${product.id}`} className="product-card__title">
          {product.name}
        </h2>
        <p className="product-card__description">{product.description}</p>
        <div className="product-card__footer">
          <span className="product-card__price">
            {formatMoney(product.priceInCents, product.currency)}
          </span>
          <span className={`stock-badge ${soldOut ? 'stock-badge--empty' : ''}`}>
            {soldOut ? 'Agotado' : `${product.stock} disponibles`}
          </span>
        </div>
        <button
          type="button"
          className="button product-card__buy"
          disabled={soldOut}
          aria-label={`Pagar ${product.name} con tarjeta de crédito`}
          onClick={() => onBuy(product.id)}
        >
          Pagar con tarjeta de crédito
        </button>
      </div>
    </article>
  );
}
