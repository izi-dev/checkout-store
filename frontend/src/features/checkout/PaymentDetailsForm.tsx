import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Field } from '../../shared/ui/Field';
import { formatMoney } from '../../shared/utils/money';
import type { Product } from '../products/product';
import { CardBrandLogo } from './CardBrandLogo';
import {
  detectBrand,
  formatCardNumber,
  formatExpiry,
  onlyDigits,
  validateCard,
  type CardBrand,
  type CardForm,
} from './cardValidation';
import type { CardSummary, PaymentDetailsPayload } from './checkoutSlice';
import {
  emptyDelivery,
  hasErrors,
  validateDelivery,
  type DeliveryInfo,
} from './deliveryValidation';
import type { CardToken } from './payment/cardTokenizer';
import './PaymentDetailsForm.css';

interface PaymentDetailsFormProps {
  product: Product;
  initialQuantity: number;
  initialDelivery: DeliveryInfo | null;
  initialCard: CardSummary | null;
  onSubmit: (details: PaymentDetailsPayload) => void;
  onCancel: () => void;
  /** Exchanges the card for a gateway token (the card never reaches our API). */
  tokenize: (card: CardForm, brand: CardBrand) => Promise<CardToken>;
  now?: Date;
}

type FieldName = keyof CardForm | keyof DeliveryInfo;

export function PaymentDetailsForm({
  product,
  initialQuantity,
  initialDelivery,
  initialCard,
  onSubmit,
  onCancel,
  tokenize,
  now,
}: PaymentDetailsFormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [quantity, setQuantity] = useState(Math.min(initialQuantity, product.stock));
  // Card data lives only in this component's memory: it is never stored or persisted.
  const [card, setCard] = useState<CardForm>({
    number: '',
    holderName: initialCard?.holderName ?? '',
    expiry: '',
    cvc: '',
  });
  const [delivery, setDelivery] = useState<DeliveryInfo>(initialDelivery ?? emptyDelivery);
  const [touched, setTouched] = useState<ReadonlySet<FieldName>>(new Set());
  const [submitted, setSubmitted] = useState(false);
  const [useSavedCard, setUseSavedCard] = useState(Boolean(initialCard?.token));
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const cardErrors = useSavedCard ? {} : validateCard(card, now);
  const deliveryErrors = validateDelivery(delivery);
  const brand = detectBrand(card.number);

  const errorFor = (name: FieldName): string | undefined =>
    submitted || touched.has(name)
      ? (cardErrors as Record<string, string>)[name] ?? (deliveryErrors as Record<string, string>)[name]
      : undefined;

  const touch = (name: FieldName) => () => setTouched((prev) => new Set(prev).add(name));

  const updateCard =
    (name: keyof CardForm, format: (value: string) => string = (v) => v) =>
    (event: ChangeEvent<HTMLInputElement>) =>
      setCard((prev) => ({ ...prev, [name]: format(event.target.value) }));

  const updateDelivery = (name: keyof DeliveryInfo) => (event: ChangeEvent<HTMLInputElement>) =>
    setDelivery((prev) => ({ ...prev, [name]: event.target.value }));

  const resolveCard = async (): Promise<CardSummary> => {
    if (useSavedCard && initialCard) return initialCard;
    const token = await tokenize(card, brand!);
    return { ...token, holderName: card.holderName.trim() };
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitted(true);
    setSubmitError(null);
    if (hasErrors(cardErrors) || hasErrors(deliveryErrors) || (!useSavedCard && !brand)) {
      // Wait for the error state to render, then focus the first invalid field.
      queueMicrotask(() =>
        formRef.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus(),
      );
      return;
    }
    let cardSummary: CardSummary;
    setSubmitting(true);
    try {
      cardSummary = await resolveCard();
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'No pudimos validar la tarjeta');
      setSubmitting(false);
      return;
    }
    onSubmit({
      quantity,
      delivery: {
        fullName: delivery.fullName.trim(),
        email: delivery.email.trim(),
        phone: delivery.phone.replace(/\s/g, ''),
        address: delivery.address.trim(),
        city: delivery.city.trim(),
        region: delivery.region.trim(),
      },
      card: cardSummary,
    });
  };

  return (
    <form ref={formRef} className="payment-form" noValidate onSubmit={handleSubmit}>
      <section className="payment-form__product" aria-label="Producto">
        <img src={product.imageUrl} alt="" width={72} height={54} />
        <div className="payment-form__product-info">
          <strong>{product.name}</strong>
          <span>{formatMoney(product.priceInCents * quantity, product.currency)}</span>
        </div>
        <div className="quantity" role="group" aria-label="Cantidad">
          <button
            type="button"
            className="quantity__button"
            aria-label="Disminuir cantidad"
            disabled={quantity <= 1}
            onClick={() => setQuantity((q) => q - 1)}
          >
            −
          </button>
          <output className="quantity__value" aria-live="polite">
            {quantity}
          </output>
          <button
            type="button"
            className="quantity__button"
            aria-label="Aumentar cantidad"
            disabled={quantity >= product.stock}
            onClick={() => setQuantity((q) => q + 1)}
          >
            +
          </button>
        </div>
      </section>

      <fieldset className="payment-form__group">
        <legend>Tarjeta de crédito</legend>
        {useSavedCard && initialCard ? (
          <div className="saved-card">
            <CardBrandLogo brand={initialCard.brand} />
            <span className="saved-card__text">
              <strong>•••• {initialCard.last4}</strong>
              <span>{initialCard.holderName}</span>
            </span>
            <button type="button" className="button button--ghost" onClick={() => setUseSavedCard(false)}>
              Usar otra tarjeta
            </button>
          </div>
        ) : (
          <>
          <Field
            label="Número de tarjeta"
            inputMode="numeric"
            autoComplete="cc-number"
            placeholder="4242 4242 4242 4242"
            value={card.number}
            onChange={updateCard('number', formatCardNumber)}
            onBlur={touch('number')}
            error={errorFor('number')}
            adornment={<CardBrandLogo brand={brand} />}
          />
          <Field
            label="Nombre en la tarjeta"
            autoComplete="cc-name"
            value={card.holderName}
            onChange={updateCard('holderName')}
            onBlur={touch('holderName')}
            error={errorFor('holderName')}
          />
          <div className="payment-form__row">
            <Field
              label="Vence (MM/AA)"
              inputMode="numeric"
              autoComplete="cc-exp"
              placeholder="12/28"
              value={card.expiry}
              onChange={updateCard('expiry', formatExpiry)}
              onBlur={touch('expiry')}
              error={errorFor('expiry')}
            />
            <Field
              label="CVC"
              inputMode="numeric"
              autoComplete="cc-csc"
              type="password"
              maxLength={3}
              placeholder="123"
              value={card.cvc}
              onChange={updateCard('cvc', (v) => onlyDigits(v).slice(0, 3))}
              onBlur={touch('cvc')}
              error={errorFor('cvc')}
            />
          </div>
          </>
        )}
      </fieldset>

      <fieldset className="payment-form__group">
        <legend>Datos de entrega</legend>
        <Field
          label="Nombre completo"
          autoComplete="name"
          value={delivery.fullName}
          onChange={updateDelivery('fullName')}
          onBlur={touch('fullName')}
          error={errorFor('fullName')}
        />
        <div className="payment-form__row">
          <Field
            label="Correo"
            type="email"
            autoComplete="email"
            value={delivery.email}
            onChange={updateDelivery('email')}
            onBlur={touch('email')}
            error={errorFor('email')}
          />
          <Field
            label="Celular"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            value={delivery.phone}
            onChange={updateDelivery('phone')}
            onBlur={touch('phone')}
            error={errorFor('phone')}
          />
        </div>
        <Field
          label="Dirección"
          autoComplete="street-address"
          value={delivery.address}
          onChange={updateDelivery('address')}
          onBlur={touch('address')}
          error={errorFor('address')}
        />
        <div className="payment-form__row">
          <Field
            label="Ciudad"
            autoComplete="address-level2"
            value={delivery.city}
            onChange={updateDelivery('city')}
            onBlur={touch('city')}
            error={errorFor('city')}
          />
          <Field
            label="Departamento"
            autoComplete="address-level1"
            value={delivery.region}
            onChange={updateDelivery('region')}
            onBlur={touch('region')}
            error={errorFor('region')}
          />
        </div>
      </fieldset>

      {submitError && (
        <p className="payment-form__error" role="alert">
          {submitError}
        </p>
      )}

      <div className="payment-form__actions">
        <button type="button" className="button button--ghost" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className="button" disabled={submitting}>
          {submitting ? 'Validando…' : 'Continuar'}
        </button>
      </div>
    </form>
  );
}
