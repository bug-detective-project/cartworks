import type { Address } from './entities/Address.ts';
import type { Product } from './entities/Product.ts';
import type { Review } from './entities/Review.ts';
import type { User } from './entities/User.ts';

/** What the API says about an account: never the password hash. */
export function userView(user: User) {
  // An account without a name shows as "Customer".
  return { id: user.id, email: user.email, name: user.name ?? 'Customer', phone: user.phone, role: user.role, joinedOn: user.joinedOn };
}

export function addressView(address: Address) {
  return {
    id: address.id,
    label: address.label,
    street: address.street,
    unit: address.unit,
    city: address.city,
    state: address.state,
    zip: address.zip,
    isDefault: address.isDefault,
  };
}

/** The stars of a product: the average with one decimal place, and how many reviews it has. */
export interface Rating {
  average: number | null;
  count: number;
}

/** A product as a listing shows it. */
export function productSummaryView(product: Product, category: string, rating: Rating) {
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    priceCents: product.priceCents,
    compareAtCents: product.compareAtCents,
    stock: product.stock,
    image: product.images[0] ?? '',
    badge: product.badge,
    category,
    colors: product.colors,
    ratingAverage: rating.average,
    ratingCount: rating.count,
  };
}

/** A product as its own page shows it. */
export function productView(product: Product, category: string, rating: Rating) {
  return { ...productSummaryView(product, category, rating), description: product.description, images: product.images };
}

/** "Hannah Lee" signs her reviews as "Hannah L.". */
export function reviewAuthor(name: string | null): string {
  const [first = '', ...rest] = (name ?? 'Customer').trim().split(/\s+/);
  const last = rest.at(-1);
  return last ? `${first} ${last[0]!.toUpperCase()}.` : first;
}

export function reviewView(review: Review, author: string | null) {
  return {
    id: review.id,
    author: reviewAuthor(author),
    rating: review.rating,
    title: review.title,
    body: review.body,
    verifiedBuyer: review.verifiedBuyer,
    postedOn: review.postedOn,
  };
}
