import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { Product } from './Product.ts';
import { User } from './User.ts';

@Entity('reviews')
export class Review {
  @PrimaryGeneratedColumn()
  id!: number;

  @Index()
  @Column({ type: 'integer' })
  productId!: number;

  @ManyToOne(() => Product, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_id' })
  product!: Relation<Product>;

  @Column({ type: 'integer' })
  userId!: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: Relation<User>;

  @Column({ type: 'integer' })
  rating!: number;

  @Column({ type: 'text' })
  title!: string;

  /** Plain text, kept exactly as the customer wrote it. The screen decides how to show it. */
  @Column({ type: 'text' })
  body!: string;

  /** The customer had a delivered order with this product when the review was posted. */
  @Column({ type: 'boolean', default: false })
  verifiedBuyer!: boolean;

  @Column({ type: 'date' })
  postedOn!: string;
}
