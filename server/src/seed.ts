import type { DataSource } from 'typeorm';
import { addressRepository } from './addressRepository.ts';
import { addDays } from './clock.ts';
import { applyCoupon } from './coupons.ts';
import { Category } from './entities/Category.ts';
import { Coupon } from './entities/Coupon.ts';
import { Installment } from './entities/Installment.ts';
import { Order } from './entities/Order.ts';
import type { OrderStatus, PaymentPlan } from './entities/Order.ts';
import { OrderItem } from './entities/OrderItem.ts';
import { Product } from './entities/Product.ts';
import { ReturnItem } from './entities/ReturnItem.ts';
import { ReturnRequest } from './entities/ReturnRequest.ts';
import type { ReturnStatus } from './entities/ReturnRequest.ts';
import { Review } from './entities/Review.ts';
import { User } from './entities/User.ts';
import type { Role } from './entities/User.ts';
import { hashPassword } from './passwords.ts';
import { quote } from './pricing.ts';
import { refundCents } from './returns.ts';

/** Every sample account signs in with this password (it is in the README). */
export const DEMO_PASSWORD = 'cartworks-demo';
let demoHash: Promise<string> | undefined;

const CATEGORIES = ['Cookware', 'Tableware', 'Coffee & Tea', 'Home'];

interface SampleProduct {
  name: string;
  category: string;
  priceCents: number;
  stock: number;
  description: string;
  compareAtCents?: number;
  colors?: string[];
  photos?: number;
  badge?: string;
}

const PRODUCTS: SampleProduct[] = [
  { name: 'Enameled Dutch Oven, 5.5 qt', category: 'Cookware', priceCents: 12900, stock: 24, colors: ['Persimmon', 'Juniper', 'Oat'], photos: 2, badge: 'Best seller', description: 'Enameled cast iron that goes from stove to oven to table. Holds heat for slow braises, bakes a crusty loaf, and cleans up without seasoning.' },
  { name: 'Cast Iron Skillet, 10 in', category: 'Cookware', priceCents: 4800, stock: 61, description: 'Pre-seasoned and ready for the first sear. It only gets better with every meal you cook in it.' },
  { name: 'Chef\'s Knife, 8 in', category: 'Cookware', priceCents: 8900, stock: 17, description: 'A full-tang blade of high-carbon steel with a balanced handle, sharpened by hand before it ships.' },
  { name: 'Maple Cutting Board', category: 'Cookware', priceCents: 5400, stock: 33, description: 'Solid hard maple, finished with food-safe oil. Thick enough to stay put, light enough to carry to the table.' },
  { name: 'Turned Wood Pepper Mill', category: 'Cookware', priceCents: 3400, stock: 40, colors: ['Walnut', 'Maple', 'Olive'], description: 'Hand-turned, with a ceramic grinder that goes from a fine dust to cracked corns.' },
  { name: 'Carbon Steel Wok, 14 in', category: 'Cookware', priceCents: 6800, stock: 12, description: 'Heats fast and evenly, with a flat base for home burners and a long wooden handle that stays cool.' },
  { name: 'Stoneware Cup & Saucer', category: 'Tableware', priceCents: 2200, stock: 48, colors: ['Lagoon', 'Sand'], description: 'A wide cup for a long coffee, glazed by hand, so no two are quite the same.' },
  { name: 'Dinner Plates, set of 4', category: 'Tableware', priceCents: 5800, stock: 26, description: 'Matte stoneware with a raised rim that keeps sauces where they belong. Safe for the dishwasher and the oven.' },
  { name: 'Acacia Salad Bowl Set', category: 'Tableware', priceCents: 7200, compareAtCents: 8500, stock: 18, badge: 'Sale', description: 'One large bowl, four small ones and a pair of servers, all cut from sustainably grown acacia.' },
  { name: 'Glass Storage Jars, set of 4', category: 'Tableware', priceCents: 3200, stock: 54, description: 'Clear, thick glass with airtight lids, for flour, beans, and everything you want to see on the shelf.' },
  { name: 'Stoneware Mug', category: 'Tableware', priceCents: 1600, stock: 37, description: 'A straight-sided mug with a comfortable handle and a glossy white glaze. Holds twelve ounces.' },
  { name: 'Turned Walnut Bowl', category: 'Tableware', priceCents: 4200, stock: 4, description: 'Turned from a single piece of walnut, with a grain that makes any salad look planned. Deep enough for pasta for six.' },
  { name: 'French Press, 34 oz', category: 'Coffee & Tea', priceCents: 3950, stock: 3, description: 'Borosilicate glass in a steel frame, with a fine mesh that keeps the grounds out of the cup.' },
  { name: 'Cast Iron Teapot', category: 'Coffee & Tea', priceCents: 6200, stock: 15, photos: 2, description: 'A classic hobnail teapot with an enamel lining and a steel infuser. Keeps tea hot for an hour.' },
  { name: 'Pour-Over Kettle', category: 'Coffee & Tea', priceCents: 6400, stock: 22, description: 'A gooseneck spout for a slow, steady pour, and a built-in thermometer in the lid.' },
  { name: 'Enameled Stovetop Kettle', category: 'Coffee & Tea', priceCents: 5400, stock: 31, description: 'Enameled steel that boils fast on any burner, with a whistle you can hear from the next room.' },
  { name: 'Porcelain Tea Caddy', category: 'Coffee & Tea', priceCents: 2800, stock: 45, description: 'A hand-painted porcelain caddy with a fitted lid that keeps a quarter pound of tea fresh.' },
  { name: 'Hand-Crank Coffee Mill', category: 'Coffee & Tea', priceCents: 5200, stock: 14, description: 'An iron mill with steel burrs and a drawer for the grounds. No cord and no noise, just the crank.' },
  { name: 'Wool Throw Blanket', category: 'Home', priceCents: 9800, stock: 20, photos: 3, description: 'Woven from undyed wool in a herringbone pattern, with a hand-finished fringe. Warm, heavy, and made to last decades.' },
  { name: 'Beeswax Taper Candles, pair', category: 'Home', priceCents: 1800, stock: 0, description: 'Rolled from pure beeswax sheets. They burn slowly, without smoke, and smell faintly of honey.' },
  { name: 'Terracotta Planter', category: 'Home', priceCents: 2600, stock: 16, description: 'Unglazed terracotta with a matching saucer. It breathes, so roots stay healthy between waterings.' },
  { name: 'Wooden Serving Tray', category: 'Home', priceCents: 4600, stock: 52, description: 'Oiled hardwood with a raised edge, for breakfast in bed or everything a table needs in one trip.' },
  { name: 'Glass Bud Vase', category: 'Home', priceCents: 2200, stock: 28, description: 'Mouth-blown glass with a narrow neck that holds a single stem upright.' },
  { name: 'Brass Candlestick', category: 'Home', priceCents: 3600, stock: 19, description: 'Solid brass that darkens with age, on a wide base that catches every drip.' },
];

/** The address part of a name: "Chef's Knife, 8 in" is chefs-knife-8-in. */
export const slugOf = (name: string): string =>
  name
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/'/g, '')
    .replace(/, (set|pair).*$/, '')
    .replace(/(\d)\.(\d)/g, '$1-$2')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const PEOPLE: { name: string; email: string; role: Role; joinedOn: string; phone?: string; street: string; unit?: string; city: string; zip: string }[] = [
  { name: 'Daniel Reyes', email: 'daniel@alderandfinch.example', role: 'owner', joinedOn: '2024-03-04', street: '88 Lexington Ave', city: 'Asheville', zip: '28801' },
  { name: 'Priya Nair', email: 'priya@alderandfinch.example', role: 'staff', joinedOn: '2025-01-15', street: '17 Montford Ave', city: 'Asheville', zip: '28801' },
  { name: 'Maya Thompson', email: 'maya.thompson@example.com', role: 'customer', joinedOn: '2025-06-22', phone: '(828) 555-0142', street: '214 Haywood Rd', unit: 'Apt 3B', city: 'Asheville', zip: '28806' },
  { name: 'Jordan Blake', email: 'jordan.blake@example.com', role: 'customer', joinedOn: '2026-09-09', street: '502 Merrimon Ave', city: 'Asheville', zip: '28804' },
  { name: 'Hannah Lee', email: 'hannah.lee@example.com', role: 'customer', joinedOn: '2025-11-02', street: '31 Biltmore Ave', unit: 'Unit 5', city: 'Asheville', zip: '28801' },
  { name: 'Marcus Osei', email: 'marcus.osei@example.com', role: 'customer', joinedOn: '2026-02-18', street: '9 Elk Mountain Rd', city: 'Weaverville', zip: '28787' },
  { name: 'Sofia Petrov', email: 'sofia.petrov@example.com', role: 'customer', joinedOn: '2026-04-30', street: '140 Tunnel Rd', city: 'Asheville', zip: '28805' },
  { name: 'Elena Ruiz', email: 'elena.ruiz@example.com', role: 'customer', joinedOn: '2026-08-11', street: '76 Main St', city: 'Black Mountain', zip: '28711' },
];

interface SampleOrder {
  who: string;
  /** Days before today. */
  placed: number;
  status: OrderStatus;
  delivered?: number;
  plan?: PaymentPlan;
  coupon?: string;
  lines: [product: string, quantity: number, color?: string][];
  /** A return of the whole order. */
  returned?: { status: ReturnStatus; requested: number; decided?: number; reason: string };
}

const ORDERS: SampleOrder[] = [
  { who: 'maya.thompson', placed: 86, status: 'delivered', delivered: 80, lines: [['Maple Cutting Board', 1]], returned: { status: 'approved', requested: 75, decided: 73, reason: 'Not what I expected' } },
  { who: 'maya.thompson', placed: 46, status: 'delivered', delivered: 41, lines: [['Cast Iron Teapot', 1], ['French Press, 34 oz', 1]] },
  { who: 'hannah.lee', placed: 40, status: 'delivered', delivered: 35, lines: [['Cast Iron Skillet, 10 in', 1]] },
  { who: 'maya.thompson', placed: 24, status: 'delivered', delivered: 20, lines: [['Wool Throw Blanket', 1]] },
  { who: 'marcus.osei', placed: 16, status: 'delivered', delivered: 12, plan: 'pay_in_4', lines: [['Chef\'s Knife, 8 in', 1]] },
  { who: 'hannah.lee', placed: 9, status: 'delivered', delivered: 4, lines: [['Enameled Dutch Oven, 5.5 qt', 1, 'Juniper']], returned: { status: 'requested', requested: 1, reason: 'Arrived damaged' } },
  { who: 'sofia.petrov', placed: 3, status: 'canceled', lines: [['Maple Cutting Board', 1]] },
  { who: 'elena.ruiz', placed: 1, status: 'processing', lines: [['Pour-Over Kettle', 1], ['Porcelain Tea Caddy', 1]] },
  { who: 'jordan.blake', placed: 0, status: 'shipped', lines: [['Dinner Plates, set of 4', 1]] },
  { who: 'maya.thompson', placed: 0, status: 'processing', plan: 'pay_in_4', coupon: 'WELCOME10', lines: [['Enameled Dutch Oven, 5.5 qt', 1, 'Persimmon'], ['Stoneware Cup & Saucer', 2, 'Lagoon'], ['Beeswax Taper Candles, pair', 1]] },
];

/** The reviews of the Dutch oven are the ones on the product page of the design. */
const DUTCH_OVEN_REVIEWS: [who: string, rating: number, title: string, body: string, daysAgo: number][] = [
  ['hannah.lee', 5, 'Worth every dollar', 'Made a short rib braise the day it arrived. The lid fits tight and nothing stuck. It is **heavy**, so two hands when it is full.', 9],
  ['marcus.osei', 4, 'Great pot, color slightly darker than the photo', 'Bakes sourdough beautifully. The persimmon is a little deeper in person, which I ended up liking.', 18],
  ['sofia.petrov', 5, 'Replaced three pans', 'Soup, bread, roast chicken. I use it four nights a week.', 28],
];

const REVIEWS: [rating: number, title: string, body: string][] = [
  [5, 'Exactly as described', 'Well made and nicely packed. It arrived two days after I ordered.'],
  [4, 'Good quality for the price', 'Feels solid in the hand. I would buy it again, and I might, as a gift.'],
  [5, 'A new favorite', 'I reach for this every day now. It looks even better in person than in the photos.'],
  [4, 'Does the job well', 'No complaints after a month of use. One star off because the box arrived dented.'],
  [5, 'Bought a second one', 'The first was for me, the second for my sister. We are both happy.'],
  [3, 'Nice, but smaller than I expected', 'Check the measurements before you order. The quality itself is fine.'],
  [5, 'Beautiful and useful', 'It sits out on the counter because it is too pretty to put away.'],
  [4, 'Solid choice', 'Simple, sturdy, and easy to clean. What more is there to ask?'],
  [2, 'Not what the photos promise', 'The finish was uneven on mine and the color is duller in person. It works, but I expected more at this price.'],
  [3, 'Fine, nothing special', 'It does what it should. I have seen the same thing for less elsewhere.'],
  [1, 'Arrived damaged', 'There was a crack along one side when I opened the box. The return was easy, at least.'],
];

/** New on the shelf: nobody reviewed these yet, so the shop has products with no stars too. */
const NOT_REVIEWED = new Set(['Beeswax Taper Candles, pair', 'Terracotta Planter']);

/** Writes the sample shop on empty tables: the catalog, the people, and orders around `today`. */
export async function seedDatabase(dataSource: DataSource, today: string): Promise<void> {
  const day = (daysAgo: number): string => addDays(today, -daysAgo);
  demoHash ??= hashPassword(DEMO_PASSWORD);
  const passwordHash = await demoHash;

  const categories = await dataSource.getRepository(Category).save(CATEGORIES.map((name, index) => ({ name, slug: slugOf(name), position: index + 1 })));
  const categoryId = new Map(categories.map((category) => [category.name, category.id]));

  const products = await dataSource.getRepository(Product).save(
    PRODUCTS.map((product, index) => {
      const slug = slugOf(product.name);
      return {
        slug,
        name: product.name,
        description: product.description,
        priceCents: product.priceCents,
        compareAtCents: product.compareAtCents ?? null,
        stock: product.stock,
        categoryId: categoryId.get(product.category)!,
        colors: product.colors ?? [],
        images: Array.from({ length: product.photos ?? 1 }, (_, photo) => `/images/${slug}-${photo + 1}.jpg`),
        badge: product.badge ?? null,
        active: true,
        position: index + 1,
      };
    }),
  );
  const productNamed = new Map(products.map((product) => [product.name, product]));

  await dataSource.getRepository(Coupon).save([
    { code: 'WELCOME10', kind: 'percent', value: 10, minOrderCents: 0, validUntil: null, onePerCustomer: true, active: true },
    { code: 'COZY15', kind: 'amount', value: 1500, minOrderCents: 10000, validUntil: addDays(today, 34), onePerCustomer: false, active: true },
    { code: 'HARVEST20', kind: 'percent', value: 20, minOrderCents: 0, validUntil: day(27), onePerCustomer: false, active: true },
  ]);
  const coupons = new Map((await dataSource.getRepository(Coupon).find()).map((coupon) => [coupon.code, coupon]));

  const users = await dataSource
    .getRepository(User)
    .save(PEOPLE.map((person) => ({ email: person.email, name: person.name, phone: person.phone ?? null, passwordHash, role: person.role, joinedOn: person.joinedOn })));
  const userCalled = new Map(users.map((user) => [user.email.split('@')[0]!, user]));
  const addresses = addressRepository(dataSource);
  for (const [index, person] of PEOPLE.entries()) {
    await addresses.create(users[index]!.id, { label: 'Home', street: person.street, unit: person.unit, city: person.city, state: 'NC', zip: person.zip, isDefault: true });
  }
  const maya = userCalled.get('maya.thompson')!;
  await addresses.create(maya.id, { label: 'Work', street: '45 Patton Ave', unit: 'Suite 200', city: 'Asheville', state: 'NC', zip: '28801' });

  /** Who has a delivered order with which product: their reviews are marked as a verified buyer's. */
  const bought = new Set<string>();
  for (const sample of ORDERS) {
    const user = userCalled.get(sample.who)!;
    const person = PEOPLE.find((candidate) => candidate.email === user.email)!;
    const placedOn = day(sample.placed);
    const lines = sample.lines.map(([name, quantity, color]) => ({ product: productNamed.get(name)!, quantity, color: color ?? null }));
    const priced = lines.map((line) => ({ unitPriceCents: line.product.priceCents, quantity: line.quantity }));
    const subtotal = priced.reduce((sum, line) => sum + line.unitPriceCents * line.quantity, 0);
    const coupon = sample.coupon ? coupons.get(sample.coupon)! : undefined;
    const applied = coupon ? applyCoupon(coupon, { subtotalCents: subtotal, today: placedOn, previousUses: 0 }) : undefined;
    const totals = quote(priced, applied?.ok ? applied.discountCents : 0, placedOn);
    const plan = sample.plan ?? 'full';

    const order = await dataSource.getRepository(Order).save({
      userId: user.id,
      status: sample.status,
      subtotalCents: totals.subtotalCents,
      discountCents: totals.discountCents,
      couponCode: coupon?.code ?? null,
      shippingCents: totals.shippingCents,
      taxCents: totals.taxCents,
      totalCents: totals.totalCents,
      paymentPlan: plan,
      shipName: user.name,
      shipStreet: person.street,
      shipUnit: person.unit ?? null,
      shipCity: person.city,
      shipState: 'NC',
      shipZip: person.zip,
      placedOn,
      deliveredOn: sample.delivered === undefined ? null : day(sample.delivered),
    });
    const items = await dataSource.getRepository(OrderItem).save(
      lines.map((line, index) => ({
        orderId: order.id,
        productId: line.product.id,
        name: line.product.name,
        color: line.color,
        image: line.product.images[0]!,
        unitPriceCents: line.product.priceCents,
        quantity: line.quantity,
        discountCents: totals.lineDiscounts[index]!,
      })),
    );
    if (plan === 'pay_in_4') {
      // The first payment is made with the order; the later ones on their day.
      await dataSource
        .getRepository(Installment)
        .save(totals.installments.map((part) => ({ ...part, orderId: order.id, paidOn: part.dueOn <= today ? part.dueOn : null })));
    }
    if (sample.status === 'delivered') {
      lines.forEach((line) => bought.add(`${user.id}:${line.product.id}`));
    }
    if (sample.returned) {
      const request = await dataSource.getRepository(ReturnRequest).save({
        orderId: order.id,
        status: sample.returned.status,
        reason: sample.returned.reason,
        refundCents: items.reduce((sum, item) => sum + refundCents(item, item.quantity), 0),
        requestedOn: day(sample.returned.requested),
        decidedOn: sample.returned.decided === undefined ? null : day(sample.returned.decided),
      });
      await dataSource.getRepository(ReturnItem).save(items.map((item) => ({ returnRequestId: request.id, orderItemId: item.id, quantity: item.quantity })));
    }
  }

  const customers = users.filter((user) => user.role === 'customer');
  const reviews: Partial<Review>[] = [];
  for (const [index, product] of products.entries()) {
    if (index === 0) {
      for (const [who, rating, title, body, daysAgo] of DUTCH_OVEN_REVIEWS) {
        reviews.push({ productId: product.id, userId: userCalled.get(who)!.id, rating, title, body, postedOn: day(daysAgo) });
      }
      continue;
    }
    if (NOT_REVIEWED.has(product.name)) {
      continue;
    }
    // Two to four reviews each, always the same ones: nothing here is random.
    for (let k = 0; k < 2 + (index % 3); k += 1) {
      const [rating, title, body] = REVIEWS[(index * 3 + k) % REVIEWS.length]!;
      const author = customers[(index + k) % customers.length]!;
      reviews.push({ productId: product.id, userId: author.id, rating, title, body, postedOn: day(5 + ((index * 7 + k * 11) % 60)) });
    }
  }
  await dataSource.getRepository(Review).save(reviews.map((review) => ({ ...review, verifiedBuyer: bought.has(`${review.userId}:${review.productId}`) })));
}
