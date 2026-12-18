interface RatingStarsProps {
  rating: number;
  reviewCount: number;
}

const STAR = 'M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.5 7.7l5.9-.9z';

/** Five stars filled proportionally; screen readers get the number instead. */
export function RatingStars({ rating, reviewCount }: RatingStarsProps) {
  const percent = `${(Math.max(0, Math.min(5, rating)) / 5) * 100}%`;
  const label = `${rating.toLocaleString('es-CO', { minimumFractionDigits: 1 })} de 5`;
  return (
    <div className="rating" role="img" aria-label={`Calificación ${label}, ${reviewCount} opiniones`}>
      <span className="rating__stars" aria-hidden="true">
        <span className="rating__track">
          {[0, 1, 2, 3, 4].map((index) => (
            <svg key={index} viewBox="0 0 20 20" width="14" height="14">
              <path d={STAR} />
            </svg>
          ))}
        </span>
        <span className="rating__fill" style={{ width: percent }}>
          {[0, 1, 2, 3, 4].map((index) => (
            <svg key={index} viewBox="0 0 20 20" width="14" height="14">
              <path d={STAR} />
            </svg>
          ))}
        </span>
      </span>
      <span className="rating__text" aria-hidden="true">
        {rating.toLocaleString('es-CO', { minimumFractionDigits: 1 })} ({reviewCount})
      </span>
    </div>
  );
}
