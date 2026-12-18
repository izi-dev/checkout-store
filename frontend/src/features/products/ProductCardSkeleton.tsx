import type { CSSProperties } from 'react';
import { BagIcon } from '../../shared/ui/icons';

/** Same shape as a card (photo, brand, two-line title, rating, price, button), so nothing jumps. */
export function ProductCardSkeleton({ index = 0 }: { index?: number }) {
  const style = { '--i': index } as CSSProperties;
  return (
    <div className="product-card product-card--skeleton" aria-hidden="true" style={style}>
      <div className="skeleton skeleton--media" style={style}>
        <BagIcon size={36} />
      </div>
      <div className="product-card__body">
        <div className="skeleton skeleton--line skeleton-card__brand" style={style} />
        <div className="skeleton skeleton--text skeleton-card__title-1" style={style} />
        <div className="skeleton skeleton--text skeleton-card__title-2" style={style} />
        <div className="skeleton skeleton--line skeleton-card__rating" style={style} />
        <div className="skeleton skeleton--price skeleton-card__price" style={style} />
      </div>
      <div className="skeleton skeleton--button" style={style} />
    </div>
  );
}

export function ChipsSkeleton() {
  return (
    <div className="chips" aria-hidden="true">
      {[64, 84, 110, 128, 150, 92, 104].map((width, index) => (
        <div
          key={width}
          className="skeleton skeleton--chip"
          style={{ width, '--i': index } as CSSProperties}
        />
      ))}
    </div>
  );
}
