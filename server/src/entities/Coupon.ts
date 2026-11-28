import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('coupons')
export class Coupon {
  @PrimaryGeneratedColumn()
  id!: number;

  /** Always upper case. */
  @Column({ type: 'text', unique: true })
  code!: string;

  @Column({ type: 'text' })
  kind!: 'percent' | 'amount';

  /** The percentage, or the amount in cents. */
  @Column({ type: 'integer' })
  value!: number;

  @Column({ type: 'integer', default: 0 })
  minOrderCents!: number;

  /** The last day the coupon is good; null when it never ends. */
  @Column({ type: 'date', nullable: true })
  validUntil!: string | null;

  @Column({ type: 'boolean', default: false })
  onePerCustomer!: boolean;

  @Column({ type: 'boolean', default: true })
  active!: boolean;
}
