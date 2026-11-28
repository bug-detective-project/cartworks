import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { Order } from './Order.ts';
import { ReturnItem } from './ReturnItem.ts';

export type ReturnStatus = 'requested' | 'approved' | 'refused';

@Entity('return_requests')
export class ReturnRequest {
  @PrimaryGeneratedColumn()
  id!: number;

  @Index()
  @Column({ type: 'integer' })
  orderId!: number;

  @ManyToOne(() => Order, (order) => order.returns, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order!: Relation<Order>;

  @Column({ type: 'text' })
  status!: ReturnStatus;

  @Column({ type: 'text' })
  reason!: string;

  /** What the customer gets back when the shop approves. */
  @Column({ type: 'integer' })
  refundCents!: number;

  @Column({ type: 'date' })
  requestedOn!: string;

  @Column({ type: 'date', nullable: true })
  decidedOn!: string | null;

  @OneToMany(() => ReturnItem, (item) => item.request, { cascade: true })
  items!: Relation<ReturnItem[]>;
}
