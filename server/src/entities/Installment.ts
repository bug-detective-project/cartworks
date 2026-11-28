import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { Order } from './Order.ts';

/** One of the four payments of a Pay in 4 order. */
@Entity('installments')
export class Installment {
  @PrimaryGeneratedColumn()
  id!: number;

  @Index()
  @Column({ type: 'integer' })
  orderId!: number;

  @ManyToOne(() => Order, (order) => order.installments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order!: Relation<Order>;

  @Column({ type: 'integer' })
  sequence!: number;

  @Column({ type: 'date' })
  dueOn!: string;

  @Column({ type: 'integer' })
  amountCents!: number;

  @Column({ type: 'date', nullable: true })
  paidOn!: string | null;
}
