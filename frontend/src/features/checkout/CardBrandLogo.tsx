import type { CardBrand } from './cardValidation';

interface CardBrandLogoProps {
  brand: CardBrand | null;
}

/** Lightweight inline marks so detection feedback renders instantly (no image requests). */
export function CardBrandLogo({ brand }: CardBrandLogoProps) {
  if (brand === 'VISA') {
    return (
      <svg className="card-brand" viewBox="0 0 48 32" role="img" aria-label="VISA">
        <rect width="48" height="32" rx="4" fill="#1a1f71" />
        <text
          x="24"
          y="21"
          textAnchor="middle"
          fill="#fff"
          fontSize="13"
          fontStyle="italic"
          fontWeight="800"
          fontFamily="Arial, sans-serif"
        >
          VISA
        </text>
      </svg>
    );
  }
  if (brand === 'MASTERCARD') {
    return (
      <svg className="card-brand" viewBox="0 0 48 32" role="img" aria-label="MasterCard">
        <rect width="48" height="32" rx="4" fill="#111827" />
        <circle cx="19" cy="16" r="9" fill="#eb001b" />
        <circle cx="29" cy="16" r="9" fill="#f79e1b" fillOpacity="0.9" />
      </svg>
    );
  }
  return null;
}
