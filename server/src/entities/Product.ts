import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { Category } from './Category.ts';

@Entity('products')
export class Product {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'text', unique: true })
  slug!: string;

  @Column({ type: 'text' })
  name!: string;

  @Column({ type: 'text' })
  description!: string;

  @Column({ type: 'integer' })
  priceCents!: number;

  /** The price before a sale, shown struck through; null when the product is not on sale. */
  @Column({ type: 'integer', nullable: true })
  compareAtCents!: number | null;

  @Column({ type: 'integer' })
  stock!: number;

  @Index()
  @Column({ type: 'integer' })
  categoryId!: number;

  @ManyToOne(() => Category)
  @JoinColumn({ name: 'category_id' })
  category!: Relation<Category>;

  @Column({ type: 'text', array: true })
  colors!: string[];

  /** Paths of the photos, the first one being the cover. */
  @Column({ type: 'text', array: true })
  images!: string[];

  /** A short label over the photo ("Best seller"); null for none. */
  @Column({ type: 'text', nullable: true })
  badge!: string | null;

  /** A hidden product stays in old orders and leaves the shop. */
  @Column({ type: 'boolean', default: true })
  active!: boolean;

  /** The order of the "Featured" sorting. */
  @Column({ type: 'integer' })
  position!: number;
}
