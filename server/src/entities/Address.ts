import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { User } from './User.ts';

@Entity('addresses')
export class Address {
  @PrimaryGeneratedColumn()
  id!: number;

  @Index()
  @Column({ type: 'integer' })
  userId!: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: Relation<User>;

  @Column({ type: 'text' })
  label!: string;

  /** The whole address on one line: "street[, unit], city, ST ZIP". */
  @Column({ type: 'text' })
  line!: string;

  @Column({ type: 'boolean', default: false })
  isDefault!: boolean;
}
