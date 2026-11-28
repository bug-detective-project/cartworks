import { z } from 'zod';

const email = z.string().trim().min(1, 'Enter your email').regex(/^\S+@\S+\.\S+$/, 'Enter a valid email address');

export const signInSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password'),
});
export type SignInValues = z.infer<typeof signInSchema>;

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(80, 'Use at most 80 characters'),
  email,
  password: z.string().min(10, 'Use at least 10 characters'),
});
export type RegisterValues = z.infer<typeof registerSchema>;

/** The parts of an address every form of the shop asks for. The names are the ones of the contract. */
const addressParts = {
  street: z.string().trim().min(1, 'Enter the street address').max(120, 'Use at most 120 characters'),
  unit: z.string().trim().max(40, 'Use at most 40 characters'),
  city: z.string().trim().min(1, 'Enter the city').max(80, 'Use at most 80 characters'),
  state: z.string().regex(/^[A-Z]{2}$/, 'Choose a state'),
  zip: z.string().trim().regex(/^\d{5}(-\d{4})?$/, 'Enter a 5-digit ZIP code'),
};

export const shippingSchema = z.object({
  name: z.string().trim().min(1, 'Enter the name of who receives the order').max(80, 'Use at most 80 characters'),
  street: addressParts.street,
  unit: addressParts.unit,
  city: addressParts.city,
  state: addressParts.state,
  zipCode: addressParts.zip,
  paymentPlan: z.enum(['full', 'pay_in_4']),
});
export type ShippingValues = z.infer<typeof shippingSchema>;

export const addressSchema = z.object({
  label: z.string().trim().min(1, 'Give this address a name, like Home').max(40, 'Use at most 40 characters'),
  ...addressParts,
  isDefault: z.boolean(),
});
export type AddressValues = z.infer<typeof addressSchema>;

export const profileSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(80, 'Use at most 80 characters'),
  email,
  phone: z.string().trim().max(30, 'Use at most 30 characters'),
});
export type ProfileValues = z.infer<typeof profileSchema>;

export const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password'),
  newPassword: z.string().min(10, 'Use at least 10 characters'),
});
export type PasswordValues = z.infer<typeof passwordSchema>;

export const STATES = ['AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC', 'FL', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY'];
