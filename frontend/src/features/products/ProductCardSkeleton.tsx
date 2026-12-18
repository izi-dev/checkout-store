/** Same shape as a card, so nothing jumps when the data arrives. */
export function ProductCardSkeleton() {
  return (
    <div className="product-card product-card--skeleton" aria-hidden="true">
      <div className="skeleton skeleton--media" />
      <div className="product-card__body">
        <div className="skeleton skeleton--line skeleton--short" />
        <div className="skeleton skeleton--line skeleton--title" />
        <div className="skeleton skeleton--line skeleton--stars" />
        <div className="skeleton skeleton--line skeleton--price" />
      </div>
      <div className="skeleton skeleton--button" />
    </div>
  );
}

export function ChipsSkeleton() {
  return (
    <div className="chips" aria-hidden="true">
      {[56, 84, 110, 120, 150, 90, 104].map((width) => (
        <div key={width} className="skeleton skeleton--chip" style={{ width }} />
      ))}
    </div>
  );
}
