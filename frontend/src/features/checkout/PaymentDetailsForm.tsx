import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Field } from '../../shared/ui/Field';
import { LockIcon } from '../../shared/ui/icons';
import { imageUrl } from '../../shared/ui/ProductImage';
import { formatMoney } from '../../shared/utils/money';
import type { CartLine } from '../cart/cartSlice';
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
import { emptyDelivery, hasErrors, validateDelivery, type DeliveryInfo } from './deliveryValidation';
import type { CardToken } from './payment/cardTokenizer';
import './PaymentDetailsForm.css';

interface PaymentDetailsFormProps {
  /** What is being bought, shown as a compact reminder. Quantities are changed in the cart. */
  lines: CartLine[];
  initialDelivery: DeliveryInfo | null;
  initialCard: CardSummary | null;
  onSubmit: (details: PaymentDetailsPayload) => void;
  onCancel: () => void;
  /** Exchanges the card for a gateway token (the card never reaches our API). */
  tokenize: (card: CardForm, brand: CardBrand) => Promise<CardToken>;
  now?: Date;
}

type FieldName = keyof CardForm | keyof DeliveryInfo;

const MAX_THUMBNAILS = 4;

function OrderPreview({ lines }: { lines: CartLine[] }) {
  const units = lines.reduce((sum, line) => sum + line.quantity, 0);
  const subtotal = lines.reduce((sum, line) => sum + line.priceInCents * line.quantity, 0);
  const extra = lines.length - MAX_THUMBNAILS;
  return (
    <section className="order-preview" aria-label="Tu pedido">
      <ul className="order-preview__thumbs">
        {lines.slice(0, MAX_THUMBNAILS).map((line) => (
          <li key={line.productId}>
            <img src={imageUrl(line.imageUrl, 112)} alt={line.name} width={56} height={56} decoding="async" />
            {line.quantity > 1 && <span className="order-preview__qty">{line.quantity}</span>}
          </li>
        ))}
        {extra > 0 && <li className="order-preview__more">+{extra}</li>}
      </ul>
      <div className="order-preview__text">
        <strong>
          {units} {units === 1 ? 'producto' : 'productos'}
        </strong>
        <span>Subtotal {formatMoney(subtotal, lines[0]?.currency ?? 'COP')}</span>
      </div>
    </section>
  );
}

export function PaymentDetailsForm({
  lines,
  initialDelivery,
  initialCard,
  onSubmit,
  onCancel,
  tokenize,
  now,
}: PaymentDetailsFormProps) {
  const formRef = useRef<HTMLFormElement>(null);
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
      ? ((cardErrors as Record<string, string>)[name] ?? (deliveryErrors as Record<string, string>)[name])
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
      <OrderPreview lines={lines} />

      <fieldset className="payment-form__group">
        <legend>Tarjeta de crédito</legend>
        <p className="payment-form__secure">
          <LockIcon size={16} /> Tus datos viajan cifrados directo a la pasarela. No los guardamos.
        </p>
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
        <button type="submit" className="button button--lg" disabled={submitting}>
          {submitting ? 'Validando tarjeta…' : 'Revisar pedido'}
        </button>
      </div>
    </form>
  );
}
