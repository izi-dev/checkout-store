export type CardBrand = 'VISA' | 'MASTERCARD';

export interface CardForm {
  number: string;
  holderName: string;
  expiry: string;
  cvc: string;
}

export type CardErrors = Partial<Record<keyof CardForm, string>>;

const CARD_LENGTH = 16;

export const onlyDigits = (value: string): string => value.replace(/\D/g, '');

/** VISA starts with 4; MasterCard with 51–55 or 2221–2720. */
export const detectBrand = (number: string): CardBrand | null => {
  const digits = onlyDigits(number);
  if (/^4/.test(digits)) return 'VISA';
  if (/^5[1-5]/.test(digits)) return 'MASTERCARD';
  const prefix = Number(digits.slice(0, 4));
  if (digits.length >= 4 && prefix >= 2221 && prefix <= 2720) return 'MASTERCARD';
  return null;
};

/** Luhn checksum: catches typos in card numbers. */
export const isLuhnValid = (number: string): boolean => {
  const digits = onlyDigits(number);
  if (digits.length === 0) return false;
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let digit = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
};

export const formatCardNumber = (value: string): string =>
  onlyDigits(value)
    .slice(0, CARD_LENGTH)
    .replace(/(\d{4})(?=\d)/g, '$1 ');

export const formatExpiry = (value: string): string => {
  const digits = onlyDigits(value).slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
};

export const parseExpiry = (expiry: string): { month: number; year: number } | null => {
  const match = /^(\d{2})\/(\d{2})$/.exec(expiry);
  if (!match) return null;
  const month = Number(match[1]);
  if (month < 1 || month > 12) return null;
  return { month, year: 2000 + Number(match[2]) };
};

/** A card is valid until the last day of its expiry month. */
export const isExpiryValid = (expiry: string, now: Date): boolean => {
  const parsed = parseExpiry(expiry);
  if (!parsed) return false;
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  if (parsed.year > currentYear + 20) return false;
  return parsed.year > currentYear || (parsed.year === currentYear && parsed.month >= currentMonth);
};

export const validateCard = (form: CardForm, now: Date = new Date()): CardErrors => {
  const errors: CardErrors = {};
  const digits = onlyDigits(form.number);

  if (digits.length !== CARD_LENGTH) {
    errors.number = 'El número debe tener 16 dígitos';
  } else if (!detectBrand(digits)) {
    errors.number = 'Solo aceptamos tarjetas VISA y MasterCard';
  } else if (!isLuhnValid(digits)) {
    errors.number = 'El número de tarjeta no es válido';
  }

  if (!/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]{3,}$/.test(form.holderName.trim())) {
    errors.holderName = 'Escribe el nombre como aparece en la tarjeta';
  }

  if (!parseExpiry(form.expiry)) {
    errors.expiry = 'Usa el formato MM/AA';
  } else if (!isExpiryValid(form.expiry, now)) {
    errors.expiry = 'La tarjeta está vencida';
  }

  if (!/^\d{3}$/.test(form.cvc)) {
    errors.cvc = 'El CVC tiene 3 dígitos';
  }

  return errors;
};
