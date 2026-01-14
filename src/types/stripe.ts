import type StripeType from 'stripe';

export type { StripeType };
export type StripeInvoice = StripeType.Invoice;
export type StripeCharge = StripeType.Charge;
export type StripeList<T> = StripeType.ApiList<T>;
export type StripeChargePaymentMethodDetails = StripeType.Charge.PaymentMethodDetails;