# Solution: The form names its fields as the contract does

**Root cause.** The contract calls the field `zip`, and the server refuses it by that name: `{ "fields": { "zip": "We don't deliver to ZIP code 99501 yet…" } }`. The checkout form registers the same input as `zipCode`. When the answer arrives, the checkout calls `setError('zip', …)`, with a cast (`field as keyof ShippingValues`) that keeps TypeScript quiet. React Hook Form stores the error under `zip`; the input shows `errors.zipCode`. The message has nowhere to appear.

## Step by step

1. **Reproduce it** with ZIP code `99501`: nothing happens on screen.
2. **Read the answer** in the browser's network tab, or with the `curl` of the ticket: status 422, the message under `fields.zip`.
3. **Follow it in the client.** In `CheckoutPage.tsx`, the `catch` loops over `error.fields` and calls `setError`. The ZIP input is `register('zipCode')` and reads `formState.errors.zipCode`.
4. **Use the contract's names in the form.** In `client/src/forms/schemas.ts`:

   ```ts
   export const shippingSchema = z.object({
     name: z.string().trim().min(1, 'Enter the name of who receives the order').max(80, 'Use at most 80 characters'),
     ...addressParts,
     paymentPlan: z.enum(['full', 'pay_in_4']),
   });
   ```

   `addressParts` already has `street`, `unit`, `city`, `state` and `zip`, the same object the saved addresses use.
5. **Reuse the shared pieces in the checkout**, as the account page does: the `AddressFields` component for the five inputs, and `applyServerErrors` to place each message:

   ```tsx
   const FIELDS = ['name', 'street', 'unit', 'city', 'state', 'zip'] as const;
   // …
   const message = applyServerErrors(error, setError, FIELDS);
   if (message) {
     setProblem({ message, cart: error instanceof ApiError && error.fields.items !== undefined });
   }
   // …
   <AddressFields register={register} errors={formState.errors} />
   ```

   `applyServerErrors` is typed by the field names: with `zipCode` in the form it would not have compiled. What has no field on the form comes back as a message for the notice at the top.
6. **Send the address as it is**: with `zip` in the form, the `zip: zipCode` mapping in the request goes away.

The reference also adds a regression test, `client/src/checkoutZip.test.tsx`: the server's ZIP error shows on the ZIP field, the address goes out with the contract's names, and the other address fields show their errors too.

Then run `npm test`, try `99501` again, and move the card to **In QA**.
