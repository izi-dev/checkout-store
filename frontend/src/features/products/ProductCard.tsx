import { memo, useEffect, useState, type CSSProperties } from 'react';
import { BagIcon, CheckIcon } from '../../shared/ui/icons';
import { ProductImage } from '../../shared/ui/ProductImage';
import { formatMoney } from '../../shared/utils/money';
import { discountPercent, LOW_STOCK_THRESHOLD, type Product } from './product';
import { RatingStars } from './RatingStars';

/** How long the button says "Agregado" after a click. */
export const ADDED_FEEDBACK_MS = 1600;

interface ProductCardProps {
  product: Product;
  categoryName?: string;
  /** Position in the grid: staggers the entrance animation and prioritizes the first row. */
  index?: number;
  /** Units of this product already in the cart. */
  inCart?: number;
  onAdd: (product: Product) => void;
}

function StockNote({ stock }: { stock: number }) {
  if (stock === 0) return <p className="stock-note stock-note--empty">Sin stock por ahora</p>;
  if (stock <= LOW_STOCK_THRESHOLD) {
    return (
      <p className="stock-note stock-note--low">
        {stock === 1 ? 'Queda 1 unidad' : `Quedan ${stock} unidades`}
      </p>
    );
  }
  return null;
}

export const ProductCard = memo(function ProductCard({
  product,
  categoryName,
  index = 0,
  inCart = 0,
  onAdd,
}: ProductCardProps) {
  const [justAdded, setJustAdded] = useState(false);
  const soldOut = product.stock === 0;
  // Everything available is already in the cart: adding more would be rejected at checkout.
  const maxedOut = !soldOut && inCart >= product.stock;
  const discount = discountPercent(product);

  useEffect(() => {
    if (!justAdded) return;
    const timer = setTimeout(() => setJustAdded(false), ADDED_FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [justAdded]);

  const add = () => {
    onAdd(product);
    setJustAdded(true);
  };

  const label = soldOut
    ? 'Agotado'
    : maxedOut
      ? 'Máximo en el carrito'
      : justAdded
        ? 'Agregado'
        : 'Agregar al carrito';

  return (
    <article
      className={`product-card${soldOut ? ' product-card--sold-out' : ''}`}
      aria-labelledby={`product-${product.id}`}
      style={{ '--i': index % 12 } as CSSProperties}
    >
      <div className="product-card__media">
        <ProductImage src={product.imageUrl} alt={product.name} priority={index < 4} />
        <div className="product-card__badges">
          {discount !== null && (
            <span className="badge badge--sale" aria-label={`${discount}% de descuento`}>
              −{discount}%
            </span>
          )}
          {soldOut && <span className="badge badge--muted">Agotado</span>}
        </div>
      </div>
      <div className="product-card__body">
        <p className="product-card__eyebrow">
          {product.brand}
          {categoryName && <span aria-hidden="true"> · {categoryName}</span>}
        </p>
        <h3 id={`product-${product.id}`} className="product-card__title">
          {product.name}
        </h3>
        <RatingStars rating={product.rating} reviewCount={product.reviewCount} />
        <div className="product-card__prices">
          <span className="product-card__price">{formatMoney(product.priceInCents, product.currency)}</span>
          {discount !== null && (
            <s className="product-card__compare" aria-label="Precio anterior">
              {formatMoney(product.compareAtPriceInCents!, product.currency)}
            </s>
          )}
        </div>
        <StockNote stock={product.stock} />
      </div>
      <button
        type="button"
        className={`button button--block product-card__add${justAdded ? ' is-added' : ''}`}
        disabled={soldOut || maxedOut}
        aria-label={soldOut || maxedOut ? `${product.name}: ${label}` : `Agregar ${product.name} al carrito`}
        onClick={add}
      >
        {justAdded ? <CheckIcon size={18} /> : <BagIcon size={18} />}
        <span aria-hidden="true">{label}</span>
      </button>
    </article>
  );
});
