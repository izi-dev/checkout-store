/** What the customer orders: the API prices it, the frontend never computes amounts to charge. */
export interface OrderItem {
  productId: string;
  quantity: number;
}

export interface QuoteLine extends OrderItem {
  productName: string;
  unitPriceInCents: number;
  amountInCents: number;
}

export interface Quote {
  lines: QuoteLine[];
  itemCount: number;
  currency: string;
  productAmountInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  totalInCents: number;
}
