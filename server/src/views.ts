import type { Address } from './entities/Address.ts';
import type { User } from './entities/User.ts';

/** What the API says about an account: never the password hash. */
export function userView(user: User) {
  return { id: user.id, email: user.email, name: user.name, phone: user.phone, role: user.role, joinedOn: user.joinedOn };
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
