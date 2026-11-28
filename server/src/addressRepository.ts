import type { DataSource } from 'typeorm';
import { Address } from './entities/Address.ts';

/** An address as the customer fills it in. */
export interface AddressInput {
  label: string;
  street: string;
  unit?: string | null;
  city: string;
  state: string;
  zip: string;
  isDefault?: boolean;
}

export interface AddressParts {
  street: string;
  unit: string | null;
  city: string;
  state: string;
  zip: string;
}

const tidy = (text: string): string => text.trim().replace(/\s+/g, ' ');

/** The parts of an address, which the table keeps on one line: "street[, unit], city, ST ZIP". */
export function splitAddressLine(line: string): AddressParts {
  const parts = line.split(',').map(tidy);
  const [state = '', zip = ''] = (parts.pop() ?? '').split(' ');
  const city = parts.pop() ?? '';
  const [street = '', unit] = parts;
  return { street, unit: unit ?? null, city, state, zip };
}

/** An address as the table keeps it, on one line. */
export function joinAddressLine(address: AddressParts): string {
  return [address.street, address.unit, address.city, `${address.state} ${address.zip}`].filter(Boolean).join(', ');
}

/** A saved address as the rest of the shop reads it: the line taken apart. */
export interface SavedAddress extends AddressParts {
  id: number;
  userId: number;
  label: string;
  isDefault: boolean;
}

/**
 * The addresses of a customer. This is the only module that touches the addresses table: every
 * read and write is scoped to the customer, so nobody reaches another customer's address by its id.
 */
export function addressRepository(dataSource: DataSource) {
  const addresses = dataSource.getRepository(Address);
  const fields = (input: AddressInput) => ({
    label: input.label,
    line: joinAddressLine({ street: input.street, unit: input.unit ?? null, city: input.city, state: input.state, zip: input.zip }),
  });
  /** The line is taken apart every time an address is read. */
  const saved = (row: Address): SavedAddress => ({ id: row.id, userId: row.userId, label: row.label, isDefault: row.isDefault, ...splitAddressLine(row.line) });
  /** A customer has one default address: choosing a new one releases the old. */
  const releaseDefault = async (userId: number, except: number) => {
    await addresses.createQueryBuilder().update().set({ isDefault: false }).where('user_id = :userId AND id <> :except', { userId, except }).execute();
  };

  return {
    async listFor(userId: number): Promise<SavedAddress[]> {
      return (await addresses.find({ where: { userId }, order: { isDefault: 'DESC', id: 'ASC' } })).map(saved);
    },

    async create(userId: number, input: AddressInput): Promise<SavedAddress> {
      const address = await addresses.save(addresses.create({ ...fields(input), userId, isDefault: input.isDefault ?? false }));
      if (address.isDefault) {
        await releaseDefault(userId, address.id);
      }
      return saved(address);
    },

    /** The updated address, or undefined when the customer has no address with this id. */
    async update(userId: number, id: number, input: AddressInput): Promise<SavedAddress | undefined> {
      const address = await addresses.findOneBy({ id, userId });
      if (!address) {
        return undefined;
      }
      Object.assign(address, fields(input), input.isDefault === undefined ? {} : { isDefault: input.isDefault });
      await addresses.save(address);
      if (address.isDefault) {
        await releaseDefault(userId, address.id);
      }
      return saved(address);
    },

    /** False when the customer has no address with this id. */
    async remove(userId: number, id: number): Promise<boolean> {
      const result = await addresses.delete({ id, userId });
      return (result.affected ?? 0) > 0;
    },
  };
}
