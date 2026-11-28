import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { OrderItem } from './OrderItem.ts';
import { ReturnRequest } from './ReturnRequest.ts';

@Entity('return_items')
export class ReturnItem {
  @PrimaryGeneratedColumn()
  id!: number;

  @Index()
  @Column({ type: 'integer' })
  returnRequestId!: number;

  @ManyToOne(() => ReturnRequest, (request) => request.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'return_request_id' })
  request!: Relation<ReturnRequest>;

  @Column({ type: 'integer' })
  orderItemId!: number;

  @ManyToOne(() => OrderItem, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_item_id' })
  orderItem!: Relation<OrderItem>;

  @Column({ type: 'integer' })
  quantity!: number;
}
