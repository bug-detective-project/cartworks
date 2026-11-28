import type { components } from './schema';

/** The shapes of the API, straight from the contract (server/openapi.yaml). Nothing here is written by hand. */
type Schemas = components['schemas'];

export type User = Schemas['User'];
export type Role = Schemas['Role'];
export type Address = Schemas['Address'];
export type AddressInput = Schemas['AddressInput'];
export type Category = Schemas['Category'];
export type ProductSummary = Schemas['ProductSummary'];
export type Product = Schemas['Product'];
export type Review = Schemas['Review'];
export type ReviewInput = Schemas['ReviewInput'];
export type CartLine = Schemas['CartLine'];
export type CouponCheck = Schemas['CouponCheck'];
export type Quote = Schemas['Quote'];
export type QuoteLine = Schemas['QuoteLine'];
export type Installment = Schemas['Installment'];
export type ShippingAddress = Schemas['ShippingAddress'];
export type OrderInput = Schemas['OrderInput'];
export type Order = Schemas['Order'];
export type OrderItem = Schemas['OrderItem'];
export type OrderStatus = Schemas['OrderStatus'];
export type ReturnRequest = Schemas['ReturnRequest'];
export type ReturnInput = Schemas['ReturnInput'];
export type AdminSummary = Schemas['AdminSummary'];
export type AdminProduct = Schemas['AdminProduct'];
export type ProductInput = Schemas['ProductInput'];
export type ProductChanges = Schemas['ProductChanges'];
export type Coupon = Schemas['Coupon'];
export type CouponInput = Schemas['CouponInput'];
