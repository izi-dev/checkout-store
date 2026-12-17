/** Price breakdown calculated by the API: the frontend never computes amounts to charge. */
export interface Quote {
  productId: string;
  quantity: number;
  currency: string;
  unitPriceInCents: number;
  productAmountInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  totalInCents: number;
}
