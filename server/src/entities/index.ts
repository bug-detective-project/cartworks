import { Address } from './Address.ts';
import { Category } from './Category.ts';
import { Coupon } from './Coupon.ts';
import { Installment } from './Installment.ts';
import { Order } from './Order.ts';
import { OrderItem } from './OrderItem.ts';
import { Product } from './Product.ts';
import { ReturnItem } from './ReturnItem.ts';
import { ReturnRequest } from './ReturnRequest.ts';
import { Review } from './Review.ts';
import { User } from './User.ts';

/** Every table of the shop. */
export const ENTITIES = [User, Address, Category, Product, Review, Coupon, Order, OrderItem, Installment, ReturnRequest, ReturnItem];
