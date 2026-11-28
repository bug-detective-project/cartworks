import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { Installment } from './Installment.ts';
import { OrderItem } from './OrderItem.ts';
import { ReturnRequest } from './ReturnRequest.ts';
import { User } from './User.ts';

export type OrderStatus = 'processing' | 'shipped' | 'delivered' | 'canceled';
export type PaymentPlan = 'full' | 'pay_in_4';

/** The first order of the shop was AF-10001. */
export const orderNumber = (id: number): string => `AF-${10000 + id}`;

@Entity('orders')
export class Order {
  @PrimaryGeneratedColumn()
  id!: number;

  @Index()
  @Column({ type: 'integer' })
  userId!: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user!: Relation<User>;

  @Column({ type: 'text' })
  status!: OrderStatus;

  @Column({ type: 'integer' })
  subtotalCents!: number;

  @Column({ type: 'integer' })
  discountCents!: number;

  @Column({ type: 'text', nullable: true })
  couponCode!: string | null;

  @Column({ type: 'integer' })
  shippingCents!: number;

  @Column({ type: 'integer' })
  taxCents!: number;

  @Column({ type: 'integer' })
  totalCents!: number;

  @Column({ type: 'text' })
  paymentPlan!: PaymentPlan;

  // The address the order went to, copied: editing or removing a saved address changes no order.
  @Column({ type: 'text' })
  shipName!: string;

  @Column({ type: 'text' })
  shipStreet!: string;

  @Column({ type: 'text', nullable: true })
  shipUnit!: string | null;

  @Column({ type: 'text' })
  shipCity!: string;

  @Column({ type: 'text' })
  shipState!: string;

  @Column({ type: 'text' })
  shipZip!: string;

  @Column({ type: 'date' })
  placedOn!: string;

  @Column({ type: 'date', nullable: true })
  deliveredOn!: string | null;

  @OneToMany(() => OrderItem, (item) => item.order, { cascade: true })
  items!: Relation<OrderItem[]>;

  @OneToMany(() => Installment, (installment) => installment.order, { cascade: true })
  installments!: Relation<Installment[]>;

  @OneToMany(() => ReturnRequest, (request) => request.order)
  returns!: Relation<ReturnRequest[]>;
}
